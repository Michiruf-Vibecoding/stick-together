// Things a hand can hold and use. A new one: a class that extends Item, its defineEntity with the handle at (-0.3, 0) and
// the business end towards +x, a line in Items.make, and a model in src/view/models.ts.
import {
    after, defineEntity, Match, Physics2D, simulate, Simulated, Vec2, Vec3, View, type i32,
} from "@purrnet/cheetah";
import { fx } from "../view/fx.js";
import { Fighter, Item } from "./fighter.js";
import { LevelPart } from "./part.js";
import { Thing } from "./thing.js";
import { ITEM_MEETS, L_ITEM, STRIKABLE } from "./tuning.js";

export enum ItemKind { Any, Bat, Blaster, Bomb }

/** Swings, and hits everything on its way once. */
export class Bat extends Item {
    swing: i32 = 0;
    struck: Simulated[] = [];

    use() {
        this.swing = 16;
        this.cooldown = 34;
        this.struck.length = 0;
        const at = this.place;
        View(() => fx.swing(at.x, at.y));
    }

    /** Back over the shoulder first, then through. */
    tilt(): number {
        if (this.swing === 0) return 0.9;
        return this.swing > 10 ? 1.9 : -1;
    }

    @simulate @after(Item) hits(body: Physics2D.Body) {
        if (this.swing === 0) return;
        this.swing -= 1;
        const fighter = this.holder;
        if (fighter === null) {
            this.swing = 0;
            return;
        }
        if (this.swing > 10) return;
        const way = fighter.punchWay;
        const tip = body.position.add(Thing.turn(new Vec2(0.25, 0), body.angle));
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: 0.65 }), tip, { mask: STRIKABLE })) {
            if (!(other instanceof Thing) || other.family === fighter.family || this.struck.includes(other)) continue;
            const what: Simulated = other;
            if (what instanceof Bat && what.holder === fighter) continue;
            this.struck.push(other);
            Fighter.strike(other, way.scale(13).add(new Vec2(0, 5)), 40, 26, fighter.side, fighter.family, tip);
        }
    }
}

/** Shoots, and kicks back. */
export class Blaster extends Item {
    ammo: i32 = 8;
    /** Ticks it lies around empty. */
    litter: i32 = 0;

    use() {
        const fighter = this.holder;
        if (fighter === null) return;
        const at = this.place;
        if (this.ammo === 0) {
            this.cooldown = 20;
            View(() => fx.spark(at.x, at.y));
            return;
        }
        this.ammo -= 1;
        this.cooldown = 16;
        const way = fighter.punchWay.lengthSq() > 0 ? fighter.punchWay : new Vec2(fighter.facing, 0);
        const from = at.add(way.scale(0.35));
        Shot.spawn({ position: new Vec3(from.x, from.y, 0), velocity: way.scale(34), side: fighter.side, family: fighter.family });
        if (fighter.thing !== null) fighter.thing.push = fighter.thing.push.sub(way.scale(3.2));
        const angle = Math.atan2(way.y, way.x);
        View(() => fx.shot(from.x, from.y, angle));
    }

    tilt(): number { return 0; }

    @simulate @after(Item) tidy() {
        if (this.ammo > 0 || this.holder !== null) return;
        this.litter += 1;
        if (this.litter > 150) this.destroy();
    }
}

/** Lit by its button, or by a hard hit. Then everybody should be somewhere else. */
export class Bomb extends Item {
    lit = false;
    fuse: i32 = 130;

    use() {
        this.cooldown = 20;
        if (this.lit) return;
        this.lit = true;
        const at = this.place;
        View(() => fx.fuse(at.x, at.y));
    }

    tilt(): number { return 0; }

    /** Thrown, it goes off soon. */
    thrown() {
        this.use();
        this.fuse = Math.min(this.fuse, 60);
    }

    @simulate @after(Item) burn(body: Physics2D.Body, thing: Thing) {
        if (!this.lit) return;
        this.fuse -= 1;
        if (this.fuse > 0) return;
        const holder = this.holder;
        if (holder !== null) holder.letGo();
        Items.explode(body.position, 3.4, thing.lastSide, this);
        this.destroy();
    }
}

/** A flying bullet. It has no body: each tick it looks along its way. */
export class Shot extends Simulated {
    velocity = Vec2.zero;
    side: i32 = -1;
    family: i32 = 0;
    life: i32 = 70;

    @simulate fly() {
        const from = new Vec2(this.position.x, this.position.y);
        const to = from.add(this.velocity.scale(Match.deltaTime));
        let end = false;
        // The world, props, torsos and items: not hands and ropes, nor the one who shot
        for (const hit of Physics2D.raycastAll(from, to, { mask: 45 })) {
            const other = hit.entity;
            if (!(other instanceof Thing) || other.family === this.family) continue;
            Fighter.strike(other, this.velocity.scale(0.2), 20, 8, this.side, this.family, hit.point);
            const at = hit.point;
            View(() => fx.spark(at.x, at.y));
            end = true;
            break;
        }
        this.life -= 1;
        if (end || this.life <= 0) {
            this.destroy();
            return;
        }
        this.position = new Vec3(to.x, to.y, 0);
    }
}

export const BatItem = defineEntity({
    bat: Bat, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ITEM, mask: ITEM_MEETS }),
    wood: new Physics2D.CapsuleCollider({ a: new Vec2(-0.35, 0), b: new Vec2(0.5, 0), radius: 0.07, density: 1.6, friction: 0.5 }),
});

export const BlasterItem = defineEntity({
    blaster: Blaster, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ITEM, mask: ITEM_MEETS }),
    frame: new Physics2D.BoxCollider({ size: new Vec2(0.65, 0.22), density: 1.6, friction: 0.5 }),
});

export const BombItem = defineEntity({
    bomb: Bomb, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ITEM, mask: ITEM_MEETS, angularDamping: 1 }),
    shell: new Physics2D.CircleCollider({ radius: 0.24, density: 1.6, friction: 0.6, bounce: 0.25 }),
});

export class Items extends Simulated {
    static make(kind: ItemKind, at: Vec2) {
        let which: i32 = kind;
        if (kind === ItemKind.Any) which = 1 + Math.floor(Math.random() * 3);
        if (which === 1) BatItem.spawn({ position: at });
        else if (which === 2) BlasterItem.spawn({ position: at });
        else BombItem.spawn({ position: at });
        View(() => fx.appear(at.x, at.y));
    }

    static explode(at: Vec2, radius: number, side: i32, source: Simulated) {
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius }), at, { mask: STRIKABLE })) {
            if (!(other instanceof Thing) || other === source) continue;
            const away = other.at.sub(at);
            const near = 1 - Math.min(0.75, away.length() / radius * 0.75);
            const way = away.lengthSq() > 0.01 ? away.normalized() : new Vec2(0, 1);
            // A bomb is nobody's friend: it hurts whoever stands there
            Fighter.strike(other, way.scale(17 * near).add(new Vec2(0, 4 * near)), 75 * near, 40, -1, 0, at);
            const what: Simulated = other;
            if (what instanceof Bomb && !what.lit) {
                what.lit = true;
                what.fuse = 12;
            }
        }
        View(() => fx.blast(at.x, at.y, radius));
    }
}

