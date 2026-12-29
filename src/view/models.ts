// A model for everything in the match but the fighters. Cheetah moves each one to where the match has its entity.
import * as THREE from "three";
import type { Simulation } from "@purrnet/three";
import { BatItem, BombItem, GunItem, ItemKind, JunkBox, Shot } from "../sim/items.js";
import { Area, Cargo, Crate, Lift, Link, Slab, Stuff, Tile, ZoneKind, type Zone } from "../sim/kit.js";
import { Round } from "../sim/round.js";
import { themeOf } from "./stage.js";
import { TEAMS } from "./words.js";

const DEPTH = 2.4;
const flat = (color: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color });
const materials = {
    ice: new THREE.MeshPhongMaterial({ color: "#bfe6ff", shininess: 90, specular: "#ffffff" }),
    rubber: flat("#ff6fae"), danger: flat("#e5383b"), ledge: flat("#c99a5f"), platform: flat("#e8b04a"), peg: flat("#39414f"),
    wood: flat("#b9824c"), trim: flat("#8a5c30"), rope: flat("#c8a878"), metal: flat("#4c566a"), black: flat("#23262e"),
    bat: flat("#d9a35c"), glow: new THREE.MeshBasicMaterial({ color: "#fff2a8" }), hot: new THREE.MeshBasicMaterial({ color: "#ff7a3d" }),
    ball: flat("#fafafa"), blade: flat("#c9d1dc"), olive: flat("#5f7a45"), violet: flat("#7a4de0"), red: flat("#d8433f"), stripe: flat("#ff5d3d"),
};
const grounds = new Map<string, THREE.Material>();

function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}

function tube(r: number, r2: number, long: number, material: THREE.Material, x = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, long, 14), material);
    mesh.rotation.z = -Math.PI / 2;
    mesh.position.x = x;
    mesh.castShadow = true;
    return mesh;
}

const group = (...parts: THREE.Object3D[]) => new THREE.Group().add(...parts);

function ground(): THREE.Material {
    const color = themeOf(Round.level).ground;
    if (!grounds.has(color)) grounds.set(color, flat(color));
    return grounds.get(color)!;
}

function block(stuff: Stuff, w: number, h: number): THREE.Object3D {
    switch (stuff) {
        case Stuff.Ice: return box(w, h, DEPTH, materials.ice);
        case Stuff.Rubber: return box(w, h, DEPTH, materials.rubber);
        case Stuff.Ledge: return box(w, h, DEPTH * 0.8, materials.ledge);
        case Stuff.Platform: return group(box(w, h, DEPTH * 0.8, materials.platform), box(0.2, 0.2, DEPTH, materials.metal));
        case Stuff.Peg: return tubeAcross(w);
        case Stuff.Tile: return box(w - 0.06, h, DEPTH, materials.trim);
        case Stuff.Saw: {
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.42, 0.14, 28), materials.blade);
            disc.rotation.x = Math.PI / 2;
            disc.castShadow = true;
            const made = group(disc);
            for (let i = 0; i < 12; i++) {
                const tooth = new THREE.Mesh(new THREE.ConeGeometry(w * 0.1, w * 0.2, 3), materials.danger);
                const way = i / 12 * Math.PI * 2;
                tooth.position.set(Math.cos(way) * w * 0.46, Math.sin(way) * w * 0.46, 0);
                tooth.rotation.z = way - Math.PI / 2 - 0.5;
                made.add(tooth);
            }
            return made;
        }
        case Stuff.Danger: {
            const made = group(box(w, h * 0.6, DEPTH, materials.danger, 0, -h * 0.2));
            const count = Math.max(1, Math.floor(w / 0.45));
            const spike = new THREE.ConeGeometry(0.2, h * 0.5 + 0.15, 4);
            for (let i = 0; i < count; i++) {
                for (const z of [-0.6, 0, 0.6]) {
                    const mesh = new THREE.Mesh(spike, materials.danger);
                    mesh.position.set((i + 0.5) / count * w - w / 2, h * 0.3, z);
                    made.add(mesh);
                }
            }
            return made;
        }
        default: {
            const top = box(w, Math.min(0.18, h), DEPTH + 0.1, ground(), 0, h / 2 - Math.min(0.09, h / 2));
            const body = box(w, h, DEPTH, ground());
            return group(body, top);
        }
    }
}

/** Each gun has its own outline, so you know from afar what somebody holds. */
function gun(kind: ItemKind): THREE.Object3D {
    const grip = box(0.12, 0.26, 0.12, materials.black, -0.24, -0.1);
    switch (kind) {
        case ItemKind.Shotgun: return group(grip, box(0.36, 0.15, 0.13, materials.trim, -0.2, 0.05), tube(0.055, 0.055, 0.8, materials.metal, 0.3), box(0.26, 0.13, 0.15, materials.wood, 0.25, -0.05));
        case ItemKind.Rocket: return group(grip, tube(0.14, 0.14, 1.05, materials.olive, 0.05), tube(0.2, 0.14, 0.2, materials.olive, -0.5), tube(0.02, 0.13, 0.28, materials.red, 0.66));
        case ItemKind.Minigun: return group(grip, box(0.4, 0.32, 0.28, materials.black, -0.1, 0.02), tube(0.12, 0.12, 0.7, materials.metal, 0.4), tube(0.15, 0.15, 0.08, materials.hot, 0.62));
        case ItemKind.CrateGun: return group(grip, box(0.42, 0.36, 0.34, materials.wood, 0.1, 0.06), box(0.1, 0.46, 0.44, materials.trim, 0.32, 0.06));
        default: return group(grip, box(0.6, 0.17, 0.16, materials.metal, 0.03, 0.06), box(0.1, 0.1, 0.18, materials.hot, 0.32, 0.06));
    }
}

function tubeAcross(w: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.8, 16), materials.peg);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
}

/** A marked area, with a color that says whose it is. */
class ZoneView {
    readonly root = new THREE.Group();
    private readonly fill: THREE.MeshBasicMaterial;
    private readonly flag?: THREE.Mesh;

    constructor(private readonly zone: Zone, private readonly colorOf: (side: number) => string) {
        this.fill = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.25, depthWrite: false });
        const { x: w, y: h } = zone.size;
        if (zone.kind === ZoneKind.Checkpoint) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2), materials.metal);
            pole.position.set(0, 1.1 - h / 2, -0.7);
            this.flag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.05), new THREE.MeshLambertMaterial({ color: "#9aa4b5" }));
            this.flag.position.set(0.42, 1.9 - h / 2, -0.7);
            this.root.add(pole, this.flag);
            return;
        }
        const area = new THREE.Mesh(new THREE.BoxGeometry(w, h, DEPTH * 0.7), this.fill);
        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(area.geometry), new THREE.LineBasicMaterial({ color: "#ffffff" }));
        this.root.add(area, edge);
        if (zone.kind === ZoneKind.Exit) {
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 4), materials.glow);
            arrow.rotation.z = Math.PI;
            arrow.position.y = h / 2 + 0.7;
            this.root.add(arrow);
        }
    }

    update(time: number): void {
        const { zone } = this;
        if (this.flag) {
            (this.flag.material as THREE.MeshLambertMaterial).color.set(zone.taken >= 0 ? "#5fd38a" : "#9aa4b5");
            this.flag.rotation.y = Math.sin(time * 4) * 0.25;
            return;
        }
        const own = zone.kind === ZoneKind.DropOff && zone.side >= 0 ? TEAMS[zone.side]! : zone.kind === ZoneKind.Exit ? "#8dffb0" : "#ffffff";
        this.fill.color.set(zone.kind === ZoneKind.Hill && zone.taken >= 0 ? this.colorOf(zone.taken) : own);
        this.fill.opacity = 0.22 + Math.sin(time * 3) * 0.06;
    }
}

export class Models {
    private readonly zones = new Map<Zone, ZoneView>();

    constructor(private readonly sim: Simulation, colorOf: (side: number) => string) {
        sim.models(Slab, (e) => block(e.block.stuff, e.block.size.x, e.block.size.y));
        sim.models(Lift, (e) => block(e.block.stuff, e.block.size.x, e.block.size.y));
        sim.models(Tile, (e) => block(e.block.stuff, e.block.size.x, e.block.size.y));
        const crate = (s: number) => group(box(s * 0.94, s * 0.94, s * 0.94, materials.wood),
            ...[-1, 1].flatMap((i) => [box(s, s * 0.14, s, materials.trim, 0, i * s * 0.43), box(s * 0.14, s, s, materials.trim, i * s * 0.43)]));
        sim.models(Crate, (e) => crate(e.prop.size.x));
        sim.models(JunkBox, (e) => crate(e.junk.size));
        sim.models(Cargo, () => {
            const shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), materials.ball);
            shell.castShadow = true;
            const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 28), materials.stripe);
            stripe.rotation.y = Math.PI / 2;
            return group(shell, stripe);
        });
        sim.models(Link, () => {
            const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.36, 3, 8), materials.rope);
            mesh.castShadow = true;
            return mesh;
        });
        sim.models(BatItem, () => group(tube(0.1, 0.05, 0.62, materials.bat, 0.24), tube(0.045, 0.055, 0.34, materials.black, -0.24)));
        sim.models(GunItem, (e) => gun(e.gun.kind));
        sim.models(BombItem, (e) => {
            const shell = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), (e.bomb.pulls ? materials.violet : materials.black).clone());
            shell.castShadow = true;
            shell.name = "shell";
            return group(shell, box(0.07, 0.16, 0.07, materials.rope, 0, 0.28));
        });
        sim.models(Shot, (e) => {
            const rocket = e.blast > 0;
            const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(rocket ? 0.13 : 0.06, 0.5, 3, 8), rocket ? materials.red : materials.glow);
            mesh.rotation.z = Math.atan2(e.velocity.y, e.velocity.x) - Math.PI / 2;
            return group(mesh);
        });
        sim.models(Area, (e) => {
            const view = new ZoneView(e.zone, colorOf);
            this.zones.set(e.zone, view);
            return view.root;
        });
    }

    update(time: number): void {
        const { sim } = this;
        for (const [zone, view] of this.zones) {
            if (zone.alive) view.update(time);
            else this.zones.delete(zone);
        }
        for (const bomb of sim.entities(BombItem)) {
            const shell = sim.modelOf(bomb)?.getObjectByName("shell") as THREE.Mesh | undefined;
            if (!shell || !bomb.bomb.lit) continue;
            // Blinks faster and faster
            const on = Math.sin((130 - bomb.bomb.fuse) ** 1.6 * 0.02) > 0;
            if (bomb.bomb.pulls) {
                shell.scale.setScalar(1 + Math.max(0, 95 - bomb.bomb.fuse) / 95 * 1.6 + (on ? 0.12 : 0));
                continue;
            }
            (shell.material as THREE.MeshLambertMaterial).color.set(on ? "#ff4d3d" : "#23262e");
            shell.scale.setScalar(1 + (130 - bomb.bomb.fuse) / 130 * 0.25);
        }
    }
}
