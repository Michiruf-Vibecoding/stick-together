// What levels are built from. A level calls the static methods of Kit; every place is the middle of the thing.
import {
    defineEntity, Events, Match, on, Physics2D, simulate, Simulated, Vec2, Vec3, type i32,
} from "@purrnet/cheetah";
import { Item } from "./fighter.js";
import { ItemKind, Items } from "./items.js";
import { LevelPart } from "./part.js";
import { NO_SIDE, Phase, Round } from "./round.js";
import { Thing } from "./thing.js";
import { L_LEDGE, L_PROP, L_ROPE, L_WORLD } from "./tuning.js";

/** What a block is made of. It decides how it looks and how it behaves. */
export enum Stuff { Ground, Ice, Rubber, Danger, Ledge, Platform, Peg, Saw, Tile }
export enum ZoneKind { Exit, DropOff, Hill, Checkpoint }

/** A solid block of the level. */
export class Block extends Simulated {
    stuff: Stuff = Stuff.Ground;
    size = Vec2.one;
}

/** Moves its block there and back, turns it, or both. */
export class Mover extends Simulated {
    home = Vec2.zero;
    travel = Vec2.zero;
    /** Seconds for the way there and back. */
    period = 4;
    /** Radians a second. */
    turning = 0;
    age = 0;

    @simulate ride(body: Physics2D.Body) {
        const step = Match.fixedDeltaTime;
        this.age += step;
        if (this.age >= this.period) this.age -= this.period;
        const swing = 0.5 - 0.5 * Math.cos(this.age / this.period * 6.2831853);
        body.velocity = this.home.add(this.travel.scale(swing)).sub(body.position).scale(1 / step);
        body.spin = this.turning;
    }
}

/** A tile that shakes, and then falls out of the level. */
export class Crumble extends Simulated {
    /** Ticks of play until it falls. */
    wait: i32 = 600;

    @simulate hang(body: Physics2D.Body) {
        if (Round.phase === Phase.Playing || this.wait <= 0) this.wait -= 1;
        if (this.wait > 70) return;
        if (this.wait > 0) {
            body.velocity = new Vec2(this.wait % 6 < 3 ? 1.6 : -1.6, 0);
            return;
        }
        body.velocity = new Vec2(0, Math.max(-22, body.velocity.y - 0.4));
        if (body.position.y < Round.floor - 3) this.destroy();
    }
}

/** Something loose. It's gone once it falls out of the level; cargo comes back to where it started. */
export class Prop extends Simulated {
    size = Vec2.one;
    cargo = false;
    home = Vec2.zero;
    thing: Thing | null = null;

    @on(Events.EarlySpawned) made(thing: Thing) { this.thing = thing; }

    @simulate fall(body: Physics2D.Body, thing: Thing) {
        if (body.position.y > Round.floor) return;
        if (!this.cargo) {
            this.destroy();
            return;
        }
        body.position = this.home;
        body.angle = 0;
        body.velocity = Vec2.zero;
        body.spin = 0;
        thing.lastSide = NO_SIDE;
        this.snap();
    }
}

/** One link of a rope. */
export class RopeLink extends Simulated {
    long = 0.4;
}

/** Where fighters start. In Teams a side only uses its own; -1 is for everybody. */
export class SpawnPoint extends Simulated {
    side: i32 = -1;
    at = Vec2.zero;
}

/** A marked area. What it means is up to the goal. */
export class Zone extends Simulated {
    kind: ZoneKind = ZoneKind.Exit;
    at = Vec2.zero;
    size = Vec2.one;
    side: i32 = -1;
    /** Checkpoints count up along the way. */
    order: i32 = 0;
    /** The side that has it now, for show. */
    taken: i32 = -1;

    holds(p: Vec2): boolean {
        return Math.abs(p.x - this.at.x) <= this.size.x * 0.5 && Math.abs(p.y - this.at.y) <= this.size.y * 0.5;
    }
}

/** Brings an item, and another once that one was taken. With a spread they fall from the sky, one after the other. */
export class Dispenser extends Simulated {
    kind: ItemKind = ItemKind.Any;
    at = Vec2.zero;
    spread = 0;
    every: i32 = 420;
    wait: i32 = 60;

    @simulate watch() {
        this.wait -= 1;
        if (this.wait > 0) return;
        let near = false;
        let count: i32 = 0;
        for (const item of Item.findAll()) {
            count += 1;
            if (item.place.distance(this.at) < 1.5) near = true;
        }
        if ((near && this.spread === 0) || count >= 9) {
            this.wait = 60;
            return;
        }
        Items.make(this.kind, this.at.add(new Vec2((Math.random() * 2 - 1) * this.spread, 0)));
        this.wait = this.every;
    }
}

export const Slab = defineEntity({
    block: Block, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ type: "static" }),
    shape: new Physics2D.BoxCollider({ friction: 0.7 }),
});

export const Lift = defineEntity({
    block: Block, thing: Thing, part: LevelPart, mover: Mover,
    body: new Physics2D.Body({ type: "kinematic" }),
    shape: new Physics2D.BoxCollider({ friction: 0.9 }),
});

export const Tile = defineEntity({
    block: Block, thing: Thing, part: LevelPart, crumble: Crumble,
    body: new Physics2D.Body({ type: "kinematic" }),
    shape: new Physics2D.BoxCollider({ friction: 0.7 }),
});

export const Crate = defineEntity({
    prop: Prop, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_PROP }),
    shape: new Physics2D.BoxCollider({ density: 0.9, friction: 0.6 }),
});

export const Cargo = defineEntity({
    prop: Prop, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_PROP, angularDamping: 0.6 }),
    shape: new Physics2D.CircleCollider({ radius: 0.42, density: 1.6, friction: 0.8, bounce: 0.35 }),
});

export const Link = defineEntity({
    link: RopeLink, thing: Thing, part: LevelPart,
    body: new Physics2D.Body({ layer: L_ROPE, mask: 0, linearDamping: 0.15, angularDamping: 0.6 }),
    shape: new Physics2D.CapsuleCollider({ a: new Vec2(0, -0.17), b: new Vec2(0, 0.17), radius: 0.07, density: 6 }),
});

export const Start = defineEntity({ spawn: SpawnPoint, part: LevelPart });
export const Area = defineEntity({ zone: Zone, part: LevelPart });
export const Source = defineEntity({ dispenser: Dispenser, part: LevelPart });

export class Kit extends Simulated {
    /** A solid block, turned by `angle` radians. */
    static block(x: number, y: number, w: number, h: number, stuff: Stuff, angle: number) {
        const size = new Vec2(w, h);
        const ice = stuff === Stuff.Ice;
        const rubber = stuff === Stuff.Rubber;
        const danger = stuff === Stuff.Danger;
        const ledge = stuff === Stuff.Ledge;
        Slab.spawn({
            block: { stuff, size },
            thing: { fixed: true, grippy: !ice && !danger, slick: ice, bouncy: rubber, deadly: danger, ledge },
            body: { position: new Vec2(x, y), angle, layer: ledge ? L_LEDGE : L_WORLD },
            shape: { size, friction: ice ? 0.03 : 0.7, bounce: rubber ? 0.9 : 0 },
        });
    }

    static ground(x: number, y: number, w: number, h: number) { Kit.block(x, y, w, h, Stuff.Ground, 0); }
    static ice(x: number, y: number, w: number, h: number) { Kit.block(x, y, w, h, Stuff.Ice, 0); }
    static rubber(x: number, y: number, w: number, h: number) { Kit.block(x, y, w, h, Stuff.Rubber, 0); }
    /** Knocks out on touch. */
    static danger(x: number, y: number, w: number, h: number) { Kit.block(x, y, w, h, Stuff.Danger, 0); }
    /** Fighters jump up through it, and drop down with "down". */
    static ledge(x: number, y: number, w: number) { Kit.block(x, y, w, 0.22, Stuff.Ledge, 0); }

    /** A platform that goes to (x + dx, y + dy) and back in `period` seconds, turning by `turning` radians a second. */
    static lift(x: number, y: number, w: number, h: number, dx: number, dy: number, period: number, turning: number) {
        const size = new Vec2(w, h);
        const home = new Vec2(x, y);
        Lift.spawn({
            block: { stuff: Stuff.Platform, size }, thing: { fixed: true },
            mover: { home, travel: new Vec2(dx, dy), period, turning },
            body: { position: home }, shape: { size },
        });
    }

    /** A saw blade that goes there and back like a lift. It knocks out on touch. */
    static saw(x: number, y: number, size: number, dx: number, dy: number, period: number) {
        const home = new Vec2(x, y);
        Lift.spawn({
            block: { stuff: Stuff.Saw, size: new Vec2(size, size) }, thing: { fixed: true, grippy: false, deadly: true },
            mover: { home, travel: new Vec2(dx, dy), period, turning: 9 },
            body: { position: home }, shape: { size: new Vec2(size * 0.75, size * 0.75) },
        });
    }

    /** A piece of floor that falls after `seconds` of play. */
    static tile(x: number, y: number, w: number, h: number, seconds: number) {
        const size = new Vec2(w, h);
        Tile.spawn({
            block: { stuff: Stuff.Tile, size }, thing: { fixed: true }, crumble: { wait: Math.round(seconds * 60) },
            body: { position: new Vec2(x, y) }, shape: { size },
        });
    }

    static crate(x: number, y: number, size: number) {
        const box = new Vec2(size, size);
        Crate.spawn({
            prop: { size: box, home: new Vec2(x, y) }, thing: { mass: size * size * 0.9 },
            body: { position: new Vec2(x, y) }, shape: { size: box },
        });
    }

    /** What Deliver is about. */
    static cargo(x: number, y: number) {
        const at = new Vec2(x, y);
        Cargo.spawn({ prop: { size: new Vec2(0.84, 0.84), cargo: true, home: at }, thing: { mass: 0.89 }, body: { position: at } });
    }

    /** A rope of `links` pieces of 0.4 that hangs from (x, y). */
    static rope(x: number, y: number, links: i32) {
        const size = new Vec2(0.36, 0.36);
        const peg = Slab.spawn({
            block: { stuff: Stuff.Peg, size }, thing: { fixed: true },
            body: { position: new Vec2(x, y) }, shape: { size },
        });
        let last = Link.spawn({ thing: { rope: true, mass: 0.4 }, body: { position: new Vec2(x, y - 0.2) } });
        Physics2D.hingeJoint(peg, last, { anchorB: new Vec2(0, 0.2) });
        for (let i: i32 = 1; i < links; i++) {
            const next = Link.spawn({ thing: { rope: true, mass: 0.4 }, body: { position: new Vec2(x, y - 0.2 - i * 0.4) } });
            Physics2D.hingeJoint(last, next, { anchorA: new Vec2(0, -0.2), anchorB: new Vec2(0, 0.2) });
            last = next;
        }
    }

    static start(x: number, y: number, side: i32) {
        Start.spawn({ spawn: { at: new Vec2(x, y), side }, position: new Vec3(x, y, 0) });
    }

    static zone(kind: ZoneKind, x: number, y: number, w: number, h: number, side: i32) {
        Area.spawn({ zone: { kind, at: new Vec2(x, y), size: new Vec2(w, h), side }, position: new Vec3(x, y, 0) });
    }

    static checkpoint(x: number, y: number, order: i32) {
        const at = new Vec2(x, y);
        Area.spawn({ zone: { kind: ZoneKind.Checkpoint, at, size: new Vec2(2, 3), order }, position: new Vec3(x, y, 0) });
    }

    static items(x: number, y: number, kind: ItemKind, seconds: i32) {
        Source.spawn({ dispenser: { at: new Vec2(x, y), kind, every: seconds * 60 }, position: new Vec3(x, y, 0) });
    }

    /** Weapons fall from the sky, anywhere up to `spread` from the middle. */
    static drops(spread: number, seconds: number) {
        Source.spawn({ dispenser: { at: new Vec2(0, 11), spread, every: Math.round(seconds * 60), wait: 20 }, position: new Vec3(0, 11, 0) });
    }

    /** Eight starts, from the outside in, so that two or three begin far apart. */
    static starts(x: number, y: number, step: number) {
        for (let i: i32 = 0; i < 8; i++) {
            const out = x - Math.floor(i / 2) * step;
            Kit.start(i % 2 === 0 ? -out : out, y, -1);
        }
    }
}
