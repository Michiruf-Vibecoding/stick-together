// Things a hand can hold and use. A new one: a class that extends Item, its defineEntity with the handle at (-0.3, 0) and
// the business end towards +x, a line in Items.make, and a model in src/view/models.ts.
import {
    after, defineEntity, Match, Physics2D, simulate, Simulated, Vec2, Vec3, View, type i32,
} from "@purrnet/cheetah";
import { fx } from "../view/fx.js";
import { Fighter, Item } from "./fighter.js";
import { LevelPart } from "./part.js";
import { Round } from "./round.js";
import { Thing } from "./thing.js";
import { ITEM_MEETS, L_ITEM, L_PROP, STRIKABLE } from "./tuning.js";

export enum ItemKind { Any, Bat, Blaster, Bomb, Shotgun, Rocket, Minigun, CrateGun, Hole }
const KINDS = 8;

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
            if (fighter.parried(other, way)) return;
            Fighter.strike(other, way.scale(8).add(new Vec2(0, 5)), 100, 16, fighter.side, fighter.family, tip);
        }
    }
}

/** Shoots, and kicks back: hard enough to fly with. What it shoots depends on its kind. */
export class Gun extends Item {
    kind: ItemKind = ItemKind.Blaster;
    ammo: i32 = 8;
    /** Ticks it lies around empty. */
    litter: i32 = 0;

    tilt(): number { return 0; }
    wanted(): boolean { return this.ammo > 0; }
    tossed(): boolean { return this.ammo <= 0 && this.cooldown === 0; }
    range(): number { return 11; }

    use() {
        const fighter = this.holder;
        if (fighter === null || this.ammo <= 0) return;
        this.ammo -= 1;
        const way = fighter.punchWay;
        const from = this.place.add(way.scale(0.35));
        let kick = 3.5;
        this.cooldown = 13;
        if (this.kind === ItemKind.Shotgun) {
            for (let i: i32 = -2; i <= 2; i++) this.fire(fighter, from, Thing.turn(way, i * 0.09), 36, 24, 2.2, 0);
            kick = 12;
            this.cooldown = 34;
        } else if (this.kind === ItemKind.Rocket) {
            this.fire(fighter, from, way, 21, 60, 6, 2.8);
            kick = 11;
            this.cooldown = 44;
        } else if (this.kind === ItemKind.Minigun) {
            this.fire(fighter, from, Thing.turn(way, (Math.random() - 0.5) * 0.22), 34, 12, 1.2, 0);
            kick = 1.9;
            this.cooldown = 4;
        } else if (this.kind === ItemKind.CrateGun) {
            const size = 0.55 + Math.random() * 0.4;
            const spot = this.place.add(way.scale(0.6));
            JunkBox.spawn({
                junk: { size }, thing: { mass: size * size * 0.9, lastFamily: fighter.family, lastSide: fighter.side, settle: 14, ghost: -fighter.family },
                body: { position: spot, velocity: way.scale(22), spin: 6, group: -fighter.family }, shape: { size: new Vec2(size, size) },
            });
            kick = 7;
            this.cooldown = 24;
        } else {
            this.fire(fighter, from, way, 36, 35, 4.5, 0);
        }
        if (fighter.thing !== null) fighter.thing.push = fighter.thing.push.sub(way.scale(kick));
        fighter.twist += way.x * kick * 0.7;
        // Sliding back over the ground, too
        if (kick > 6) fighter.reel = Math.max(fighter.reel, 9);
        const angle = Math.atan2(way.y, way.x);
        View(() => fx.shot(from.x, from.y, angle, kick));
    }

    fire(fighter: Fighter, from: Vec2, way: Vec2, speed: number, damage: number, push: number, blast: number) {
        Shot.spawn({ position: new Vec3(from.x, from.y, 0), velocity: way.scale(speed), damage, push, blast, side: fighter.side, family: fighter.family });
    }

    @simulate @after(Item) tidy() {
        if (this.ammo > 0 || this.holder !== null) return;
        this.litter += 1;
        if (this.litter > 120) this.destroy();
    }
}

/** What the crate gun shoots. It lies in the way for a while. */
export class Junk extends Simulated {
    size = 0.7;
    life: i32 = 420;

    @simulate rot(body: Physics2D.Body) {
        this.life -= 1;
        if (this.life > 0 && body.position.y > Round.floor) return;
        const at = body.position;
        View(() => fx.spark(at.x, at.y));
        this.destroy();
    }
}

/** Goes off some time after it was thrown, or was hit hard. One that pulls draws everybody in first. */
export class Bomb extends Item {
    pulls = false;
    lit = false;
    fuse: i32 = 130;

    use() {
        if (this.lit) return;
        this.lit = true;
        const at = this.place;
        View(() => fx.fuse(at.x, at.y));
    }

    tilt(): number { return 0; }
    wanted(): boolean { return !this.lit; }
    tossed(): boolean { return true; }
    range(): number { return 7; }

    thrown() {
        this.use();
        this.fuse = this.pulls ? 130 : 60;
    }

    @simulate @after(Item) burn(body: Physics2D.Body, thing: Thing) {
        if (!this.lit) return;
        this.fuse -= 1;
        if (this.pulls && this.fuse < 95) {
            body.velocity = body.velocity.scale(0.8).add(new Vec2(0, 0.4));
            for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: 6.5 }), body.position, { mask: STRIKABLE })) {
                if (!(other instanceof Thing) || other === thing) continue;
                const way = body.position.sub(other.at);
                const far = way.length();
                if (far < 0.4) continue;
                other.push = other.push.add(way.scale((1.25 - far * 0.13) / far * other.mass));
                const what: Simulated = other;
                if (what instanceof Fighter && what.reel < 2) what.reel = 2;
            }
        }
        if (this.fuse > 0) return;
        const holder = this.holder;
        if (holder !== null) holder.letGo();
        Items.explode(body.position, this.pulls ? 2.6 : 3.4, this);
        this.destroy();
    }
}

/** A flying bullet or rocket. It has no body: each tick it looks along its way. */
export class Shot extends Simulated {
    velocity = Vec2.zero;
    damage = 20;
    push = 5;
    /** It explodes, this far around. */
    blast = 0;
    side: i32 = -1;
    family: i32 = 0;
    life: i32 = 70;

    @simulate fly() {
        const from = new Vec2(this.position.x, this.position.y);
        const to = from.add(this.velocity.scale(Match.deltaTime));
        let end = false;
        // The world, props, torsos and items: not ropes, nor the one who shot, nor what somebody holds
        for (const hit of Physics2D.raycastAll(from, to, { mask: 45 })) {
            const other = hit.entity;
            if (!(other instanceof Thing) || other.family === this.family) continue;
            const what: Simulated = other;
            if (what instanceof Item && what.holder !== null) continue;
            const at = hit.point;
            if (what instanceof Fighter && what.guarding) {
                // Back to where the one who blocks points, and now it's theirs
                this.velocity = what.reach.scale(this.velocity.length() * 1.1);
                this.side = what.side;
                this.family = what.family;
                this.life = 70;
                this.position = new Vec3(at.x, at.y, 0);
                View(() => fx.clang(at.x, at.y));
                return;
            }
            Fighter.strike(other, this.velocity.normalized().scale(this.push), this.damage, 0, this.side, this.family, at);
            if (this.blast > 0) Items.explode(at, this.blast, this);
            else View(() => fx.spark(at.x, at.y));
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

export const GunItem = defineEntity({
    gun: Gun, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ITEM, mask: ITEM_MEETS }),
    frame: new Physics2D.BoxCollider({ size: new Vec2(0.65, 0.22), density: 1.6, friction: 0.5 }),
});

export const JunkBox = defineEntity({
    junk: Junk, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_PROP }),
    shape: new Physics2D.BoxCollider({ density: 0.9, friction: 0.6, bounce: 0.2 }),
});

export const BombItem = defineEntity({
    bomb: Bomb, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ITEM, mask: ITEM_MEETS, angularDamping: 1 }),
    shell: new Physics2D.CircleCollider({ radius: 0.24, density: 1.6, friction: 0.6, bounce: 0.25 }),
});

export class Items extends Simulated {
    /** `kind` is an ItemKind. */
    static make(kind: i32, at: Vec2) {
        let which = kind;
        if (which <= 0 || which > KINDS) which = 1 + Math.floor(Math.random() * KINDS);
        if (which === ItemKind.Bat) BatItem.spawn({ position: at });
        else if (which === ItemKind.Bomb) BombItem.spawn({ position: at });
        else if (which === ItemKind.Hole) BombItem.spawn({ position: at, bomb: { pulls: true } });
        else if (which === ItemKind.Shotgun) GunItem.spawn({ position: at, gun: { kind: ItemKind.Shotgun, ammo: 8 } });
        else if (which === ItemKind.Rocket) GunItem.spawn({ position: at, gun: { kind: ItemKind.Rocket, ammo: 6 } });
        else if (which === ItemKind.Minigun) GunItem.spawn({ position: at, gun: { kind: ItemKind.Minigun, ammo: 130 } });
        else if (which === ItemKind.CrateGun) GunItem.spawn({ position: at, gun: { kind: ItemKind.CrateGun, ammo: 12 } });
        else GunItem.spawn({ position: at, gun: { kind: ItemKind.Blaster, ammo: 20 } });
        View(() => fx.appear(at.x, at.y));
    }

    static explode(at: Vec2, radius: number, source: Simulated) {
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius }), at, { mask: STRIKABLE })) {
            if (!(other instanceof Thing) || other === source) continue;
            const away = other.at.sub(at);
            const near = 1 - Math.min(0.75, away.length() / radius * 0.75);
            const way = away.lengthSq() > 0.01 ? away.normalized() : new Vec2(0, 1);
            // A bomb is nobody's friend: it hurts whoever stands there
            Fighter.strike(other, way.scale(12 * near).add(new Vec2(0, 4 * near)), 130 * near, 24, -1, 0, at);
            const what: Simulated = other;
            if (what instanceof Bomb && !what.lit) {
                what.lit = true;
                what.fuse = 12;
            }
        }
        View(() => fx.blast(at.x, at.y, radius));
    }
}

