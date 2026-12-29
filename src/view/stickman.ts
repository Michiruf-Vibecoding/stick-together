// Draws a fighter. The match has only its torso; head, arms and legs are loose weights here, pulled to where they should be
// by muscles: strong ones while it stands, none while it tumbles. So they swing, lag behind and flop over edges.
import * as THREE from "three";
import { Cling, type Fighter } from "../sim/fighter.js";
import { ARM_LENGTH, BLOCK_TICKS, CARRY_REACH, HAND_REACH, HEAD_RADIUS, HEAD_Y, PUNCH_TICKS, RIDE_HEIGHT, SHOULDER_Y } from "../sim/tuning.js";
import { LAYER } from "./flat.js";

const THICK = 0.085;
const rod = new THREE.PlaneGeometry(2, 1);
const ball = new THREE.CircleGeometry(1, 32);
const dark = new THREE.MeshBasicMaterial({ color: "#1c2230" });
const barBack = new THREE.MeshBasicMaterial({ color: "#1c2230", transparent: true, opacity: 0.55 });
const yellow = new THREE.MeshBasicMaterial({ color: "#ffd84a", side: THREE.DoubleSide });
const star = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const far = i % 2 ? 0.065 : 0.15, turn = i * Math.PI / 5 + Math.PI / 2;
    return new THREE.Vector2(Math.cos(turn) * far, Math.sin(turn) * far);
})));
const plane = new THREE.PlaneGeometry(1, 1);

/** A solid block of the level, for limbs to lie on. */
export type Solid = { x: number; y: number; w: number; h: number; angle: number };

/** The end of a limb: a weight with a speed of its own. */
class Weight {
    readonly at = new THREE.Vector3();
    readonly speed = new THREE.Vector3();

    /** A muscle pulls it to `goal`, which moves with `carried`. `strength` 0 is limp. */
    move(goal: THREE.Vector3, carried: { x: number; y: number }, strength: number, damping: number, seconds: number): void {
        const steps = Math.max(1, Math.ceil(seconds * 240)), dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
            const drag = strength > 0 ? 2 * damping * strength : 0.8;
            this.speed.x += ((goal.x - this.at.x) * strength * strength - (this.speed.x - (strength > 0 ? carried.x : 0)) * drag) * dt;
            this.speed.y += ((goal.y - this.at.y) * strength * strength - (this.speed.y - (strength > 0 ? carried.y : 0)) * drag - (strength > 0 ? 0 : 26)) * dt;
            this.at.addScaledVector(this.speed, dt);
        }
    }

    /** No further than `most` from where it's attached. */
    tether(root: THREE.Vector3, most: number): void {
        const way = this.at.clone().sub(root).setZ(0);
        const far = way.length();
        if (far <= most) return;
        way.divideScalar(far);
        this.at.copy(root).addScaledVector(way, most);
        const out = this.speed.dot(way);
        if (out > 0) this.speed.addScaledVector(way, -out);
    }

    /** Out of what is solid. */
    collide(solids: readonly Solid[]): void {
        const thick = 0.1;
        for (const s of solids) {
            const c = Math.cos(s.angle), n = Math.sin(s.angle), dx = this.at.x - s.x, dy = this.at.y - s.y;
            const x = dx * c + dy * n, y = dy * c - dx * n;
            const inX = s.w / 2 + thick - Math.abs(x), inY = s.h / 2 + thick - Math.abs(y);
            if (inX <= 0 || inY <= 0) continue;
            const px = inX < inY ? Math.sign(x) * inX : 0, py = inX < inY ? 0 : Math.sign(y) * inY;
            this.at.x += px * c - py * n;
            this.at.y += px * n + py * c;
            if (inX < inY) this.speed.x *= -0.2;
            else { this.speed.y *= -0.2; this.speed.x *= 0.8; }
        }
    }
}

/** A limb of two straight pieces with a round joint. */
class Limb {
    private readonly pieces: THREE.Mesh[];
    private readonly joint: THREE.Mesh;
    readonly end: THREE.Mesh;

    constructor(parent: THREE.Object3D, material: THREE.Material, endSize: number) {
        this.pieces = [new THREE.Mesh(rod, material), new THREE.Mesh(rod, material)];
        this.joint = new THREE.Mesh(ball, material);
        this.joint.scale.setScalar(THICK);
        this.end = new THREE.Mesh(ball, material);
        this.end.scale.setScalar(endSize);
        for (const mesh of [...this.pieces, this.joint, this.end]) {
            parent.add(mesh);
        }
    }

    /** From `a` to `b`, with the joint out to the side `bend` says. */
    pose(a: THREE.Vector3, b: THREE.Vector3, length: number, bend: number): void {
        const way = b.clone().sub(a);
        const far = Math.max(0.001, way.length());
        const out = Math.sqrt(Math.max(0, (length / 2) ** 2 - (Math.min(far, length) / 2) ** 2));
        const middle = a.clone().add(b).multiplyScalar(0.5);
        middle.x += -way.y / far * out * bend;
        middle.y += way.x / far * out * bend;
        stretch(this.pieces[0]!, a, middle);
        stretch(this.pieces[1]!, middle, b);
        this.joint.position.copy(middle);
        this.end.position.copy(b);
    }
}

function stretch(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
    const way = b.clone().sub(a);
    const long = Math.max(0.001, Math.hypot(way.x, way.y));
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(THICK, long, 1);
    mesh.rotation.z = Math.atan2(way.y, way.x) - Math.PI / 2;
}

export class StickmanView {
    readonly root = new THREE.Group();
    private readonly material = new THREE.MeshBasicMaterial();
    private readonly headMaterial = new THREE.MeshBasicMaterial();
    private readonly trunk: THREE.Mesh;
    private readonly head: THREE.Mesh;
    /** Rounds off the hip and the shoulder. */
    private readonly joints: THREE.Mesh[];
    private readonly eyes: THREE.Mesh[] = [];
    private readonly crosses: THREE.Mesh[] = [];
    private readonly arms: Limb[];
    private readonly legs: Limb[];
    private readonly bar = new THREE.Group();
    private readonly barFill: THREE.Mesh;
    private readonly feet = [new Weight(), new Weight()];
    private readonly hands = [new Weight(), new Weight()];
    private readonly skull = new Weight();
    private readonly shield = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85, depthWrite: false }));
    private readonly glass = new THREE.Mesh(new THREE.CircleGeometry(0.93, 40), new THREE.MeshBasicMaterial({ color: "#bfe6ff", transparent: true, opacity: 0.3, depthWrite: false }));
    private readonly stars = [0, 1, 2].map(() => new THREE.Mesh(star, yellow));
    private dizzy = 0;
    private stride = 0;
    private placed = false;

    constructor(private readonly fighter: Fighter) {
        // One in front of the other, so that two who overlap don't mix
        this.root.position.z = LAYER.fighter + fighter.tint * 0.45;
        this.trunk = new THREE.Mesh(rod, this.material);
        this.head = new THREE.Mesh(ball, this.headMaterial);
        this.head.scale.setScalar(HEAD_RADIUS + 0.03);
        this.joints = [0, 1].map(() => new THREE.Mesh(ball, this.material));
        for (const joint of this.joints) joint.scale.setScalar(THICK);
        this.root.add(this.trunk, this.head, ...this.joints, ...this.stars);
        for (const side of [-1, 1]) {
            const eye = new THREE.Mesh(ball, dark);
            eye.scale.set(0.035, 0.06, 1);
            this.eyes.push(eye);
            for (const turn of [-1, 1]) {
                const cross = new THREE.Mesh(plane, dark);
                cross.scale.set(0.13, 0.03, 1);
                cross.rotation.z = turn * Math.PI / 4;
                cross.userData.side = side;
                this.crosses.push(cross);
            }
        }
        this.root.add(...this.eyes, ...this.crosses);
        this.legs = [new Limb(this.root, this.material, 0.105), new Limb(this.root, this.material, 0.105)];
        this.arms = [new Limb(this.root, this.material, 0.12), new Limb(this.root, this.material, 0.12)];
        const back = new THREE.Mesh(plane, barBack);
        back.scale.set(0.96, 0.13, 1);
        this.barFill = new THREE.Mesh(plane, new THREE.MeshBasicMaterial());
        this.barFill.position.z = 0.01;
        this.bar.add(back, this.barFill);
        this.root.add(this.bar, this.shield, this.glass);
    }

    /** `torso` is the match's body as this frame shows it, `speed` its velocity. */
    update(torso: THREE.Object3D, speed: { x: number; y: number }, limbs: string, head: string, seconds: number, solids: readonly Solid[]): void {
        const f = this.fighter;
        this.material.color.set(limbs);
        this.headMaterial.color.set(head);
        if (f.flash > 0) {
            this.material.color.set("#ffffff");
            this.headMaterial.color.set("#ffffff");
        }
        if (f.out) {
            this.material.color.lerp(new THREE.Color("#7b8290"), 0.55);
            this.headMaterial.color.lerp(new THREE.Color("#7b8290"), 0.55);
        }
        const at = torso.position;
        const from = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z).applyQuaternion(torso.quaternion).add(at);
        const hip = from(0, -0.27), neck = from(0, SHOULDER_Y + 0.14);
        const top = from(0, HEAD_Y);
        if (!this.placed) {
            this.skull.at.copy(top);
            for (const hand of this.hands) hand.at.copy(neck);
            for (const foot of this.feet) foot.at.copy(from(0, -0.9));
        }
        // The head nods, never far from where the match has it
        this.skull.move(top, speed, f.limp ? 16 : 26, 0.3, seconds);
        const nod = this.skull.at.clone().sub(top).setZ(0).clampLength(0, 0.13);
        this.skull.at.copy(top).add(nod);
        this.head.position.copy(this.skull.at).setZ(0.02);
        stretch(this.trunk, hip, this.skull.at);
        this.joints[0]!.position.copy(hip);
        this.joints[1]!.position.copy(from(0, SHOULDER_Y));
        for (const [i, eye] of this.eyes.entries()) {
            eye.position.copy(from(f.facing * 0.07 + (i === 0 ? -0.055 : 0.055), HEAD_Y + 0.03, 0.04)).add(nod);
            eye.visible = !f.limp;
        }
        for (const cross of this.crosses) {
            cross.position.copy(from(f.facing * 0.05 + (cross.userData.side as number) * 0.08, HEAD_Y + 0.02, 0.05)).add(nod);
            cross.visible = f.limp;
        }

        // Arms: firm where the match needs the hand, loose otherwise. The elbows point down and out
        for (const [i, arm] of this.arms.entries()) {
            const front = i === (f.facing > 0 ? 1 : 0);
            const shoulder = from(0, SHOULDER_Y, front ? 0.12 : -0.12);
            const hand = this.hands[i]!;
            const goal = this.handGoal(i, front, shoulder, torso).add(shoulder);
            const firm = (f.punch > 0 && f.punchArm === i) || (f.carries === 1 && front) || f.carries === 2 || f.cling !== Cling.None;
            hand.move(goal, speed, f.limp ? 0 : firm ? 75 : 21, firm ? 0.9 : 0.32, seconds);
            if (f.limp) hand.collide(solids);
            hand.tether(shoulder, ARM_LENGTH);
            hand.at.z = shoulder.z;
            arm.pose(shoulder, hand.at, ARM_LENGTH + 0.04, hand.at.x > shoulder.x ? -1 : 1);
        }

        // Legs: feet on springs that chase where a step would put them
        this.stride += speed.x * seconds * 3.1;
        const running = Math.min(1, Math.abs(speed.x) / 5);
        for (const [i, leg] of this.legs.entries()) {
            const foot = this.feet[i]!;
            const side = i === 0 ? -1 : 1;
            const goal = new THREE.Vector3();
            if (f.grounded) {
                const phase = this.stride + i * Math.PI;
                goal.set(at.x + side * 0.16 * (1 - running) + Math.sin(phase) * 0.42 * running,
                    at.y - RIDE_HEIGHT + 0.1 + Math.max(0, Math.cos(phase)) * 0.3 * running, 0);
            } else {
                // Trailing behind in the air, and pulled up while it rises
                goal.copy(from(side * 0.2 + (i === 0 ? 0.1 : 0) * f.facing, speed.y > 2 ? -0.7 : -0.86));
                goal.x -= speed.x * 0.02;
            }
            foot.move(goal, speed, f.limp ? 0 : f.grounded ? 48 : 17, f.grounded ? 0.8 : 0.3, seconds);
            if (f.limp) foot.collide(solids);
            foot.tether(hip, 0.7);
            foot.at.z = side * 0.07;
            leg.pose(hip.clone().setZ(side * 0.07), foot.at, 0.7, f.facing);
        }
        this.placed = true;

        this.shield.visible = this.glass.visible = f.guarding;
        if (f.guarding) {
            const size = 0.75 + 0.45 * f.stamina / BLOCK_TICKS;
            for (const mesh of [this.shield, this.glass]) {
                mesh.position.set(at.x, at.y + 0.05, 0.3);
                mesh.scale.setScalar(size);
            }
        }

        // Stars: this one can be grabbed
        const down = f.poise === 0 && !f.out;
        this.dizzy += seconds * 5;
        this.stars.forEach((star, i) => {
            const turn = this.dizzy + i * Math.PI * 2 / 3;
            star.visible = down;
            star.position.set(at.x + Math.cos(turn) * 0.5, at.y + 0.95 + Math.sin(turn) * 0.13, 0.35);
            star.rotation.z = turn;
        });

        const poise = f.poise / 100;
        this.bar.visible = poise < 1 && poise > 0 && !f.out;
        this.bar.position.set(at.x, at.y + 1.12, 0.3);
        this.barFill.scale.set(0.9 * poise, 0.075, 1);
        this.barFill.position.x = -0.45 * (1 - poise);
        (this.barFill.material as THREE.MeshBasicMaterial).color.set("#ffd84a");
    }

    /** Where a hand wants to be, from the shoulder. */
    private handGoal(i: number, front: boolean, shoulder: THREE.Vector3, torso: THREE.Object3D): THREE.Vector3 {
        const f = this.fighter;
        const { x, y } = f.reach;
        if (f.limp) return new THREE.Vector3(i ? 0.5 : -0.5, 0.35, 0).applyQuaternion(torso.quaternion);
        if (f.guarding) return new THREE.Vector3(x * 0.55 - y * (i ? 0.2 : -0.2), y * 0.55 + x * (i ? 0.2 : -0.2), 0);
        if (f.cling !== Cling.None && !(f.punch > 0 && f.punchArm === i)) {
            // Hand over hand
            const step = Math.sin((torso.position.x + torso.position.y) * 5 + i * Math.PI) * 0.16;
            const flat = f.cling === Cling.Ceiling;
            return new THREE.Vector3(f.clingAt.x - shoulder.x + (flat ? step + (i ? 0.12 : -0.12) : 0), f.clingAt.y - shoulder.y + (flat ? 0 : step), 0);
        }
        if (f.carries === 2) return new THREE.Vector3(x * CARRY_REACH * 0.8 - y * (i ? 0.14 : -0.14), y * CARRY_REACH * 0.8 + x * (i ? 0.14 : -0.14), 0);
        if (f.carries === 1 && front) return new THREE.Vector3(x * HAND_REACH, y * HAND_REACH, 0);
        if (f.punch > 0 && f.punchArm === i) {
            // Out fast, back slowly
            const far = f.punch > PUNCH_TICKS - 5 ? ARM_LENGTH : 0.7;
            return new THREE.Vector3(f.punchWay.x * far, f.punchWay.y * far, 0);
        }
        if (f.seeking > 0) return new THREE.Vector3(x * 0.95, y * 0.95 + (i ? 0.1 : -0.1), 0);
        // Fists up, towards where it aims
        const out = front ? 0.5 : 0.3;
        return new THREE.Vector3(x * out + f.facing * 0.08, y * out - (front ? 0.06 : 0.16), 0);
    }

    dispose(): void {
        this.root.removeFromParent();
        this.material.dispose();
        this.headMaterial.dispose();
        for (const mesh of [this.barFill, this.shield, this.glass]) (mesh.material as THREE.Material).dispose();
        this.shield.geometry.dispose();
        this.glass.geometry.dispose();
    }
}
