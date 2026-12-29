// A model for everything in the match but the fighters. Cheetah moves each one to where the match has its entity.
import * as THREE from "three";
import type { Simulation } from "@purrnet/three";
import { BatItem, BombItem, GunItem, ItemKind, JunkBox, Shot } from "../sim/items.js";
import { Area, Cargo, Crate, Lift, Link, Slab, Stuff, Tile, ZoneKind, type Zone } from "../sim/kit.js";
import { Round } from "../sim/round.js";
import { box, disc, LAYER, paint, shape, stack, taper } from "./flat.js";
import { themeOf } from "./stage.js";
import { TEAMS } from "./words.js";

const materials = {
    ice: paint("#bfe6ff"), shine: paint("#ffffff"), rubber: paint("#ff6fae"), rubberTop: paint("#ff9cc8"), danger: paint("#e5383b"),
    ledge: paint("#c99a5f"), platform: paint("#e8b04a"), peg: paint("#39414f"), wood: paint("#c48d57"), trim: paint("#8a5c30"),
    rope: paint("#b8935c"), metal: paint("#4c566a"), black: paint("#23262e"), bat: paint("#d9a35c"), glow: paint("#fff2a8"),
    hot: paint("#ff7a3d"), ball: paint("#fafafa"), blade: paint("#dbe1e9"), olive: paint("#5f7a45"), violet: paint("#7a4de0"),
    red: paint("#d8433f"), stripe: paint("#ff5d3d"),
};
const colored = new Map<string, THREE.Material>();

function themed(part: "ground" | "edge"): THREE.Material {
    const color = themeOf(Round.level)[part];
    if (!colored.has(color)) colored.set(color, paint(color));
    return colored.get(color)!;
}

/** A block with a stripe of another color along its top. */
function topped(w: number, h: number, body: THREE.Material, top: THREE.Material): THREE.Object3D {
    const thick = Math.min(0.16, h / 2);
    return stack(LAYER.block, box(w, h, body), box(w, thick, top, 0, (h - thick) / 2));
}

function block(stuff: Stuff, w: number, h: number): THREE.Object3D {
    switch (stuff) {
        case Stuff.Ice: return topped(w, h, materials.ice, materials.shine);
        case Stuff.Rubber: return topped(w, h, materials.rubber, materials.rubberTop);
        case Stuff.Ledge: return stack(LAYER.block, box(w, h, materials.ledge));
        case Stuff.Platform: return stack(LAYER.block, box(w, h, materials.platform), disc(Math.min(w, h) * 0.3, materials.metal));
        case Stuff.Peg: return stack(LAYER.block, disc(w / 2, materials.peg));
        case Stuff.Tile: return stack(LAYER.block, box(w - 0.06, h, materials.trim));
        case Stuff.Saw: {
            const points: [number, number][] = [];
            for (let i = 0; i < 14; i++) {
                // Each tooth rises slowly and falls straight
                const way = i / 14 * Math.PI * 2;
                points.push([Math.cos(way) * w * 0.4, Math.sin(way) * w * 0.4], [Math.cos(way) * w * 0.53, Math.sin(way) * w * 0.53]);
            }
            return stack(LAYER.block, new THREE.Mesh(shape(points), materials.danger), disc(w * 0.37, materials.blade), disc(w * 0.08, materials.metal));
        }
        case Stuff.Danger: {
            const count = Math.max(1, Math.round(w / 0.45)), step = w / count;
            const points: [number, number][] = [[-w / 2, -h / 2], [w / 2, -h / 2]];
            for (let i = count; i > 0; i--) points.push([i * step - w / 2, 0], [(i - 0.5) * step - w / 2, h / 2 + 0.05]);
            points.push([-w / 2, 0]);
            return stack(LAYER.block, new THREE.Mesh(shape(points), materials.danger));
        }
        default: return topped(w, h, themed("ground"), themed("edge"));
    }
}

/** Each gun has its own outline, so you know from afar what somebody holds. */
function gun(kind: ItemKind): THREE.Object3D {
    const grip = box(0.13, 0.28, materials.black, -0.24, -0.1);
    const m = materials;
    switch (kind) {
        case ItemKind.Shotgun: return stack(LAYER.item, grip, box(0.8, 0.12, m.metal, 0.3, 0.03), box(0.4, 0.17, m.trim, -0.22, 0.03), box(0.28, 0.13, m.wood, 0.27, -0.05));
        case ItemKind.Rocket: return stack(LAYER.item, grip, box(1.05, 0.28, m.olive, 0.05), taper(0.28, 0.42, 0.2, m.olive, -0.5), taper(0.03, 0.26, 0.28, m.red, 0.7));
        case ItemKind.Minigun: return stack(LAYER.item, grip, box(0.7, 0.24, m.metal, 0.4), box(0.7, 0.05, m.black, 0.4), box(0.42, 0.34, m.black, -0.08, 0.02), box(0.08, 0.32, m.hot, 0.64));
        case ItemKind.CrateGun: return stack(LAYER.item, grip, box(0.46, 0.36, m.wood, 0.1, 0.06), box(0.1, 0.48, m.trim, 0.34, 0.06));
        default: return stack(LAYER.item, grip, box(0.62, 0.18, m.metal, 0.03, 0.06), box(0.1, 0.1, m.hot, 0.32, 0.06));
    }
}

function crate(s: number): THREE.Object3D {
    const t = s * 0.13, off = (s - t) / 2;
    const brace = box(s * 1.2, t, materials.trim);
    brace.rotation.z = Math.PI / 4;
    return stack(LAYER.prop, box(s, s, materials.wood), brace, box(s, t, materials.trim, 0, off), box(s, t, materials.trim, 0, -off),
        box(t, s, materials.trim, off), box(t, s, materials.trim, -off));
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
            this.flag = new THREE.Mesh(shape([[0, -0.25], [0.8, 0], [0, 0.25]]), paint("#9aa4b5"));
            this.flag.position.set(0.04, 1.9 - h / 2, 0);
            this.root.add(stack(LAYER.zone, box(0.1, 2.2, materials.metal, 0, 1.1 - h / 2), this.flag));
            return;
        }
        const area = box(w, h, this.fill);
        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(area.geometry), new THREE.LineBasicMaterial({ color: "#ffffff" }));
        this.root.add(stack(LAYER.zone, area, edge));
        if (zone.kind === ZoneKind.Exit) {
            const arrow = new THREE.Mesh(shape([[-0.4, 0.3], [0, -0.3], [0.4, 0.3]]), materials.glow);
            arrow.position.y = h / 2 + 0.7;
            this.root.add(stack(LAYER.zone, arrow));
        }
    }

    update(time: number): void {
        const { zone } = this;
        if (this.flag) {
            (this.flag.material as THREE.MeshBasicMaterial).color.set(zone.taken >= 0 ? "#5fd38a" : "#9aa4b5");
            this.flag.scale.x = 0.9 + Math.sin(time * 4) * 0.1;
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
        sim.models(Crate, (e) => crate(e.prop.size.x));
        sim.models(JunkBox, (e) => crate(e.junk.size));
        sim.models(Cargo, () => stack(LAYER.prop, disc(0.42, materials.stripe), disc(0.35, materials.ball), box(0.8, 0.09, materials.stripe), box(0.09, 0.8, materials.stripe)));
        sim.models(Link, () => stack(LAYER.rope, box(0.11, 0.46, materials.rope)));
        sim.models(BatItem, () => stack(LAYER.item, taper(0.2, 0.1, 0.62, materials.bat, 0.2), disc(0.1, materials.bat, 0.51), box(0.34, 0.1, materials.black, -0.26)));
        sim.models(GunItem, (e) => gun(e.gun.kind));
        sim.models(BombItem, (e) => {
            const shell = disc(0.25, (e.bomb.pulls ? materials.violet : materials.black).clone());
            shell.name = "shell";
            return stack(LAYER.item, box(0.07, 0.2, materials.rope, 0, 0.29), shell, disc(0.05, materials.shine, -0.09, 0.09));
        });
        sim.models(Shot, (e) => {
            const made = e.blast > 0
                ? stack(LAYER.shot, box(0.5, 0.2, materials.red), taper(0.02, 0.2, 0.2, materials.red, 0.35), taper(0.18, 0.02, 0.4, materials.hot, -0.42))
                : stack(LAYER.shot, box(0.6, 0.11, materials.glow));
            made.rotation.z = Math.atan2(e.velocity.y, e.velocity.x);
            return new THREE.Group().add(made);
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
            (shell.material as THREE.MeshBasicMaterial).color.set(on ? "#ff4d3d" : "#23262e");
            shell.scale.setScalar(1 + (130 - bomb.bomb.fuse) / 130 * 0.25);
        }
    }
}
