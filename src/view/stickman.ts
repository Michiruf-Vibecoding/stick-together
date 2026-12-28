// Draws a fighter: the match has a torso and two hands, and everything between and below them is made up here.
import * as THREE from "three";
import type { Fighter } from "../sim/fighter.js";
import { ARM_LENGTH, HEAD_RADIUS, HEAD_Y, RIDE_HEIGHT, SHOULDER_Y } from "../sim/tuning.js";

const THICK = 0.085;
const rod = new THREE.CylinderGeometry(1, 1, 1, 10);
const ball = new THREE.SphereGeometry(1, 16, 12);
const up = new THREE.Vector3(0, 1, 0);
const dark = new THREE.MeshBasicMaterial({ color: "#1c2230" });
const barBack = new THREE.MeshBasicMaterial({ color: "#1c2230", transparent: true, opacity: 0.55 });
const plane = new THREE.PlaneGeometry(1, 1);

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
            mesh.castShadow = true;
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
    const long = Math.max(0.001, way.length());
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(THICK, long, THICK);
    mesh.quaternion.setFromUnitVectors(up, way.divideScalar(long));
}

export class StickmanView {
    readonly root = new THREE.Group();
    private readonly material = new THREE.MeshLambertMaterial();
    private readonly headMaterial = new THREE.MeshLambertMaterial();
    private readonly trunk: THREE.Mesh;
    private readonly head: THREE.Mesh;
    private readonly eyes: THREE.Mesh[] = [];
    private readonly crosses: THREE.Mesh[] = [];
    private readonly arms: Limb[];
    private readonly legs: Limb[];
    private readonly bar = new THREE.Group();
    private readonly barFill: THREE.Mesh;
    private readonly feet = [new THREE.Vector3(), new THREE.Vector3()];
    private readonly swing = [new THREE.Vector3(), new THREE.Vector3()];
    private stride = 0;
    private placed = false;

    constructor(private readonly fighter: Fighter) {
        this.trunk = new THREE.Mesh(rod, this.material);
        this.head = new THREE.Mesh(ball, this.headMaterial);
        this.head.scale.setScalar(HEAD_RADIUS + 0.03);
        this.trunk.castShadow = this.head.castShadow = true;
        this.root.add(this.trunk, this.head);
        for (const side of [-1, 1]) {
            const eye = new THREE.Mesh(ball, dark);
            eye.scale.set(0.033, 0.055, 0.02);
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
        this.root.add(this.bar);
    }

    /** `torso` and `hands` are the match's bodies as this frame shows them, `speed` the torso's velocity. */
    update(torso: THREE.Object3D, speed: { x: number; y: number }, hands: (THREE.Object3D | undefined)[], limbs: string, head: string, seconds: number): void {
        const f = this.fighter;
        this.material.color.set(limbs);
        this.headMaterial.color.set(head);
        if (f.out) {
            this.material.color.lerp(new THREE.Color("#7b8290"), 0.55);
            this.headMaterial.color.lerp(new THREE.Color("#7b8290"), 0.55);
        }
        const at = torso.position;
        const from = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z).applyQuaternion(torso.quaternion).add(at);
        const hip = from(0, -0.27), neck = from(0, SHOULDER_Y + 0.14);
        stretch(this.trunk, hip, neck);
        this.head.position.copy(from(0, HEAD_Y));

        for (const [i, eye] of this.eyes.entries()) {
            eye.position.copy(from(f.facing * 0.07 + (i === 0 ? -0.055 : 0.055), HEAD_Y + 0.03, HEAD_RADIUS + 0.02));
            eye.visible = !f.limp;
        }
        for (const cross of this.crosses) {
            cross.position.copy(from(f.facing * 0.05 + (cross.userData.side as number) * 0.08, HEAD_Y + 0.02, HEAD_RADIUS + 0.04));
            cross.visible = f.limp;
        }

        // Arms: the elbows point down and out
        for (const [i, arm] of this.arms.entries()) {
            const hand = hands[i];
            const shoulder = from(0, SHOULDER_Y, i === f.facing * 0.5 + 0.5 ? 0.12 : -0.12);
            const end = hand ? hand.position.clone().setZ(shoulder.z) : from(i ? 0.3 : -0.3, -0.3);
            arm.pose(shoulder, end, ARM_LENGTH + 0.04, end.x > shoulder.x ? -1 : 1);
        }

        // Legs: feet on springs that chase where a step would put them
        this.stride += speed.x * seconds * 3.1;
        const running = Math.min(1, Math.abs(speed.x) / 5);
        for (const [i, leg] of this.legs.entries()) {
            const foot = this.feet[i]!, swing = this.swing[i]!;
            const side = i === 0 ? -1 : 1;
            const goal = new THREE.Vector3();
            if (f.grounded) {
                const phase = this.stride + i * Math.PI;
                goal.set(at.x + side * 0.16 * (1 - running) + Math.sin(phase) * 0.42 * running,
                    at.y - RIDE_HEIGHT + 0.1 + Math.max(0, Math.cos(phase)) * 0.3 * running, 0);
            } else {
                goal.copy(from(side * 0.17, f.limp ? -0.85 : -0.8));
                goal.x -= speed.x * 0.02;
                goal.y -= Math.max(-0.2, Math.min(0.2, speed.y * 0.02));
            }
            if (!this.placed) foot.copy(goal);
            const stiff = f.grounded ? 34 : f.limp ? 9 : 14;
            swing.lerp(goal.clone().sub(foot).multiplyScalar(stiff), 1 - Math.exp(-seconds * (f.grounded ? 60 : 12)));
            foot.addScaledVector(swing, Math.min(seconds, 1 / 30));
            const away = foot.clone().sub(hip);
            if (away.length() > 0.68) foot.copy(hip).addScaledVector(away.normalize(), 0.68);
            leg.pose(hip.clone().setZ(side * 0.07), foot.clone().setZ(side * 0.07), 0.7, f.facing);
        }
        this.placed = true;

        const health = Math.max(0, f.health / 100);
        this.bar.visible = health < 1 && !f.out;
        this.bar.position.set(at.x, at.y + 1.12, 0.3);
        this.barFill.scale.set(0.9 * health, 0.075, 1);
        this.barFill.position.x = -0.45 * (1 - health);
        (this.barFill.material as THREE.MeshBasicMaterial).color.setHSL(health * 0.33, 0.75, 0.55);
    }

    dispose(): void {
        this.root.removeFromParent();
        this.material.dispose();
        this.headMaterial.dispose();
        (this.barFill.material as THREE.Material).dispose();
    }
}
