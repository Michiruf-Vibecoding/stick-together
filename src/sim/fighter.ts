// A stickman: one body that floats on a spring where its legs would be. Punching, carrying and climbing are done here,
// directly and at once. Its arms and legs are only drawn (view/stickman.ts), from what these fields say.
import {
    defineEntity, Events, MatchEvent, on, Physics2D, simulate, Simulated, Vec2, View, type EntityHandle, type i32, type PlayerID,
} from "@purrnet/cheetah";
import { fx } from "../view/fx.js";
import { Controls } from "./controls.js";
import { Phase, Round } from "./round.js";
import { Thing } from "./thing.js";
import {
    AIR_ACCEL, BLOCK_TICKS, CALM_TICKS, CARRY_REACH, CLIMB_SPEED, COYOTE, DOWN_TICKS, FREEZE, FULL_POISE, GRAB_REACH, GROUND_ACCEL, HANG, HAND_REACH, HEAD_RADIUS, HEAVY,
    HEAD_Y, HOLDABLE, HURL_SPEED, HURL_TICKS, ITEM_MEETS, JUMP_BUFFER, JUMP_SPEED, L_ITEM, L_ROPE, L_TORSO, L_WORLD, PICK_REACH, POISE_BACK, PUNCH_COOLDOWN, PUNCH_DAMAGE, PUNCH_PUSH,
    PUNCH_REACH, PUNCH_STUN, PUNCH_TICKS, RIDE_HEIGHT, RIVAL_HOLD, RUN_SPEED, SHOULDER_Y, STANDABLE, STEADY_TICKS, STRIKABLE, STRUGGLE_STEP,
    THROW_SPEED, TORSO_MASS, WAKE_STEP, WALL_JUMP_X, WALL_JUMP_Y, WALL_REACH, WALL_SLIDE,
} from "./tuning.js";

/** Something hit a fighter. */
export class Struck extends MatchEvent {
    /** How much poise it costs. */
    damage = 0;
    /** It knocks out: only the level does that. */
    lethal = false;
    push = Vec2.zero;
    at = Vec2.zero;
    /** Ticks the fighter tumbles. */
    stun: i32 = 0;
    /** The side that did it: -1 for the level. */
    side: i32 = -1;
}

/** What a fighter climbs on. */
export enum Cling { None, Wall, Ceiling, Rope }

/** What a fighter can carry and use: a bat, a blaster, a bomb. Each kind is a class of its own in items.ts. */
export abstract class Item extends Simulated {
    holder: Fighter | null = null;
    /** Where it is. */
    place = Vec2.zero;
    /** Ticks until it can be used again. */
    cooldown: i32 = 0;

    /** Its holder pressed the button. */
    abstract use(): void;
    /** How far it's turned from where the arm points, in radians. */
    abstract tilt(): number;
    /** Its holder throws it. */
    thrown() {}
    /** It's worth picking up. */
    wanted(): boolean { return true; }
    /** The hit button throws it: a bomb, or a gun without ammo. */
    tossed(): boolean { return false; }
    /** How far away a bot uses it. */
    range(): number { return 2; }

    @on(Events.EarlySpawned) made(thing: Thing) { thing.mass = 0.3; }

    @simulate carry(body: Physics2D.Body, thing: Thing) {
        this.place = body.position;
        if (this.cooldown > 0) this.cooldown -= 1;
        const fighter = this.holder;
        if (fighter !== null && fighter.thing !== null) {
            body.mask = 0;
            const side = fighter.facing > 0 ? 1 : -1;
            const off = Thing.wrap(Math.atan2(fighter.reach.y, fighter.reach.x) + this.tilt() * side - body.angle);
            body.spin = Math.min(45, Math.max(-45, off * 32));
            // Every item has its handle at (-0.3, 0), and the hand is there
            const hand = fighter.thing.at.add(new Vec2(fighter.reach.x * HAND_REACH, fighter.reach.y * HAND_REACH + SHOULDER_Y));
            const goal = hand.add(Thing.turn(new Vec2(0.3, 0), body.angle));
            body.velocity = fighter.thing.velocity.add(Thing.limit(goal.sub(body.position).scale(35), 40));
            return;
        }
        // Only a thrown one hits fighters. One that lies around would prop them up, and one from the sky is a present
        body.mask = thing.lastFamily !== 0 && body.velocity.lengthSq() > 16 ? ITEM_MEETS : ITEM_MEETS - L_TORSO;
        if (this.place.y < Round.floor) this.destroy();
    }
}

export class Fighter extends Simulated {
    /** Who it is: a side, a color and a name's owner. Given as it's made (director.ts). */
    side: i32 = 0;
    tint: i32 = 0;
    seat: i32 = 0;
    /** Nobody plays it: a bot. */
    dummy = false;
    family: i32 = 0;
    thing: Thing | null = null;

    /** How well it keeps its feet. At 0 it lies there, and a rival can grab it. */
    poise = 100;
    /** Ticks in which hits only push, after it got up. */
    steady: i32 = 0;
    /** Ticks since the last hit. */
    calm: i32 = 0;
    /** Ticks it still tumbles. */
    stun: i32 = 0;
    /** Knocked out, for this round or until it is back. */
    out = false;
    limp = false;
    /** Ticks it can hardly steer, after a hit or a throw. */
    reel: i32 = 0;
    /** Ticks nobody can take hold of it, after it got free. */
    slippery: i32 = 0;
    /** Ticks it hangs still in the air because a hit landed, and how it goes on after. */
    freeze: i32 = 0;
    kept = Vec2.zero;
    /** It blocks, and for how many ticks it still can. */
    guarding = false;
    stamina: i32 = BLOCK_TICKS;
    /** What a hit or a kick of a gun adds to its spin. */
    twist = 0;
    /** Ticks it is drawn white. */
    flash: i32 = 0;
    /** Ticks in which hitting a wall hurts it, because somebody threw it. */
    flung: i32 = 0;

    // This tick's input
    run = 0;
    aim = Vec2.zero;
    /** Where the arms point: the aim, or ahead. Always of length 1. */
    reach = new Vec2(1, 0);
    heldJump = false;
    heldGrab = false;

    facing: i32 = 1;
    grounded = false;
    coyote: i32 = 0;
    buffer: i32 = 0;
    /** Ticks after a jump in which the ground doesn't pull it back. */
    rising: i32 = 0;
    /** It went up by a jump, and is lower if the button is let go early. */
    jumping = false;
    /** Ticks after a wall jump in which it doesn't steer back. */
    steer: i32 = 0;

    /** Ticks left of a punch, which way, with which arm, and what it has hit already. */
    punch: i32 = 0;
    punchWay = Vec2.zero;
    punchArm: i32 = 0;
    punchWait: i32 = 0;
    struck: Simulated[] = [];

    /** What it carries. */
    held: Thing | null = null;
    /** It carries: 0 nothing, 1 an item, 2 somebody or something. For the page, which can't follow `held`. */
    carries: i32 = 0;
    /** Ticks left in which the grabbing arms look for something. */
    seeking: i32 = 0;
    grabWait: i32 = 0;
    /** Somebody carries it, and how worn their hold is. */
    carrier: Fighter | null = null;
    wear: i32 = 0;

    cling: Cling = Cling.None;
    /** Which side the wall is on. */
    clingSide: i32 = 1;
    /** Where the hands hold on. */
    clingAt = Vec2.zero;
    link: Thing | null = null;
    along = 0;
    grip: EntityHandle | null = null;

    age: i32 = 0;

    /** Hits anything: a fighter loses poise, everything else only gets the push. */
    static strike(what: Thing, push: Vec2, damage: number, stun: i32, side: i32, family: i32, at: Vec2) {
        const target: Simulated = what;
        if (target instanceof Fighter) {
            target.send(Struck, { damage, push, at, stun, side });
        } else {
            what.push = what.push.add(push.scale(Math.min(1.4, what.mass)));
            what.lastFamily = family;
            what.lastSide = side;
            View(() => fx.hit(at.x, at.y, 4));
        }
    }

    @on(Events.EarlySpawned) placed(thing: Thing) {
        this.thing = thing;
        this.reach = new Vec2(this.facing, 0);
        thing.family = this.family;
        thing.home = -this.family;
        thing.mass = TORSO_MASS;
    }

    @simulate step(pads: Controls, body: Physics2D.Body, thing: Thing) {
        this.age += 1;
        let move = Vec2.zero;
        let aim = Vec2.zero;
        let jump = false;
        let hit = false;
        let grab = false;
        let block = false;
        if (this.dummy) {
            if (Round.fierce) {
                const rival = this.look(thing);
                const prey = this.prey(thing);
                const hunts = prey.lengthSq() > 0;
                const edge = this.edge(thing);
                const goal = this.carries === 2 ? new Vec2(edge, 0) : hunts ? prey : this.carries === 0 ? this.wish(thing, rival) : rival;
                const range = this.botRange();
                // Straight at somebody who lies there, and straight to the edge with them
                move = this.carries === 2 || hunts ? new Vec2(Math.abs(goal.x) > (this.carries === 2 ? 1.5 : 0.5) ? (goal.x > 0 ? 0.8 : -0.8) : 0, 0) : this.botMove(thing, goal, range);
                // Not a perfect shot
                aim = rival.lengthSq() > 0.01 ? Thing.turn(rival.normalized(), Math.sin(this.age * 0.09 + this.tint * 2) * 0.3) : Vec2.zero;
                if (this.carries === 2) aim = new Vec2(edge > 0 ? 0.92 : -0.92, 0.4);
                else if (hunts) aim = prey.normalized();
                jump = this.carries === 2 ? false : this.botJump(thing, goal, move.x);
                // They let everybody get a weapon first
                hit = this.carries !== 2 && !hunts && this.age > 200 && rival.lengthSq() > 0 && rival.length() < range && (this.age + this.tint * 29) % 74 < (range > 4 ? 30 : 9);
                block = !hit && !hunts && this.carries !== 2 && (this.age + this.tint * 71) % 190 < 16;
                // It takes hold of whoever lies there, and throws them over the edge
                if (this.carries === 2) grab = Math.abs(edge) < 5 ? this.age % 12 === 0 : this.age % 90 === 0;
                else grab = hunts && prey.length() < 1.2 && this.age % 12 === 0;
            } else {
                // Struggles now and then when somebody holds it
                jump = this.carrier !== null && this.age % 60 === 0;
            }
        } else if (this.seat === 0) {
            move = pads.move0; aim = pads.aim0; jump = pads.jump0; hit = pads.hit0; grab = pads.grab0; block = pads.block0;
        } else if (this.seat === 1) {
            move = pads.move1; aim = pads.aim1; jump = pads.jump1; hit = pads.hit1; grab = pads.grab1; block = pads.block1;
        } else if (this.seat === 2) {
            move = pads.move2; aim = pads.aim2; jump = pads.jump2; hit = pads.hit2; grab = pads.grab2; block = pads.block2;
        } else {
            move = pads.move3; aim = pads.aim3; jump = pads.jump3; hit = pads.hit3; grab = pads.grab3; block = pads.block3;
        }
        if (Round.phase === Phase.Countdown) {
            move = Vec2.zero;
            jump = false;
            hit = false;
            grab = false;
            block = false;
        }
        const pressedJump = jump && !this.heldJump;
        const pressedGrab = grab && !this.heldGrab;
        this.heldJump = jump;
        this.heldGrab = grab;
        this.run = Math.min(1, Math.max(-1, move.x));
        this.aim = Thing.limit(aim, 1);
        if (this.aim.x > 0.1) this.facing = 1;
        else if (this.aim.x < -0.1) this.facing = -1;
        else if (this.aim.lengthSq() < 0.02 && this.run !== 0) this.facing = this.run > 0 ? 1 : -1;
        this.reach = this.aim.lengthSq() > 0.02 ? this.aim.normalized() : new Vec2(this.facing, 0);

        if (this.reel > 0) this.reel -= 1;
        if (this.slippery > 0) this.slippery -= 1;
        if (this.punchWait > 0) this.punchWait -= 1;
        if (this.grabWait > 0) this.grabWait -= 1;
        if (this.rising > 0) this.rising -= 1;
        if (this.steer > 0) this.steer -= 1;
        if (this.flash > 0) this.flash -= 1;
        if (this.flung > 0) this.flung -= 1;
        if (this.steady > 0) this.steady -= 1;
        this.calm += 1;
        if (this.calm > CALM_TICKS && this.poise > 0) this.poise = Math.min(FULL_POISE, this.poise + POISE_BACK);
        if (pressedJump) this.buffer = JUMP_BUFFER;
        else if (this.buffer > 0) this.buffer -= 1;

        const twist = this.twist;
        this.twist = 0;
        this.guarding = false;
        if (!block && this.stamina < BLOCK_TICKS) this.stamina += 1;

        // A hit landed: both stand still for a blink, then fly on
        if (this.freeze > 0) {
            this.freeze -= 1;
            body.velocity = this.freeze === 0 ? this.kept : Vec2.zero;
            this.twist = twist;
            return;
        }

        if (this.stun > 0) this.stun -= 1;
        if (this.poise === 0) {
            // Pressing anything gets it up sooner, but not while it flies
            if ((pressedJump || pressedGrab) && this.flung === 0) this.stun = Math.max(0, this.stun - WAKE_STEP);
            if (this.stun === 0) {
                this.poise = FULL_POISE;
                this.steady = STEADY_TICKS;
            }
        }
        this.limp = this.out || this.stun > 0;
        if (this.limp) {
            this.letGo();
            this.unhook();
            this.grounded = false;
            this.punch = 0;
            this.seeking = 0;
            body.angularDamping = 1.2;
            if (twist !== 0) body.spin = Math.min(22, Math.max(-22, body.spin + twist));
            return;
        }
        body.angularDamping = 0;

        // Somebody carries it: all it can do is struggle, and a friend's hold it can leave at once
        if (this.carrier !== null) {
            const carrier = this.carrier;
            const friend = carrier.side === this.side;
            this.grounded = false;
            this.unhook();
            if (!friend) this.wear += 1;
            if (pressedJump || pressedGrab) this.wear += friend ? RIVAL_HOLD : STRUGGLE_STEP;
            body.spin = Math.min(16, Math.max(-16, Thing.wrap(Math.sin(this.age * 0.5) * 0.35 - body.angle) * 14));
            if (this.wear >= RIVAL_HOLD) {
                this.slippery = 40;
                carrier.letGo();
                body.velocity = new Vec2(body.velocity.x, JUMP_SPEED * 0.7);
            }
            this.buffer = 0;
            return;
        }

        const at = body.position;
        let v = body.velocity;

        if (block && this.stamina > 0) {
            this.guarding = true;
            this.stamina -= 1;
            hit = false;
        }

        // A weapon is picked up by walking into it
        if (this.held === null && this.grabWait === 0) this.pick(at);

        // Grabbing: the first press takes something, the next one throws it
        if (pressedGrab) {
            if (this.carries === 1 && this.downed(at)) {
                // Somebody lies right there: the weapon is dropped for them
                this.letGo();
                this.grabWait = 0;
                this.take(at);
            } else if (this.held !== null) {
                this.fling(thing);
            } else {
                this.seeking = 14;
            }
        }
        if (this.seeking > 0) {
            this.seeking -= 1;
            if (this.held === null && this.grabWait === 0) this.take(at);
        }
        if (this.held === null) this.carries = 0;

        // Climbing, for as long as the button is held
        if (this.cling !== Cling.None && (!grab || this.held !== null)) this.unhook();
        if (this.cling === Cling.None && grab && this.held === null && this.grabWait === 0) this.hook(at);
        if (this.climbing()) {
            v = this.climb(v, at, move);
            if (this.climbing()) {
                this.grounded = false;
                this.jumping = false;
                if (this.buffer > 0) v = this.leap(v, at);
                else if (hit) this.act(thing);
                this.swing(at);
                body.velocity = v;
                const upright = Thing.wrap((this.cling === Cling.Rope ? -v.x * 0.05 : 0) - body.angle);
                body.spin = Math.min(16, Math.max(-16, upright * 12));
                return;
            }
        }

        // The ground: a spring under the torso, where the legs would be. What it stands on feels it too
        const length = RIDE_HEIGHT + 0.2;
        const through = v.y > 1.5 || move.y < -0.6;
        const ground = Physics2D.cast(new Physics2D.CircleCollider({ radius: 0.15 }), at, at.add(new Vec2(0, -length)),
            { ignore: this, mask: through ? STANDABLE - 2 : STANDABLE });
        this.grounded = false;
        let accel = AIR_ACCEL;
        let floorSpeed = 0;
        if (ground !== null && ground.normal.y > 0.45 && this.rising === 0) {
            const under = ground.entity;
            const away = ground.fraction * length + 0.15;
            if (under instanceof Thing && under !== this.held && away < RIDE_HEIGHT + 0.12) {
                if (under.deadly) {
                    this.send(Struck, { lethal: true, push: new Vec2(0, 9), at: ground.point, stun: 0, side: -1 });
                }
                const floor = under.velocity;
                const falling = v.y - floor.y;
                if (under.bouncy && falling < -2) {
                    v = new Vec2(v.x, floor.y + Math.min(19, 3 - falling));
                    this.rising = 10;
                    this.jumping = false;
                    View(() => fx.bounce(at.x, at.y - RIDE_HEIGHT));
                } else {
                    if (falling < -9) View(() => fx.land(at.x, at.y - RIDE_HEIGHT));
                    const lift = Math.min(3.2, Math.max(-0.5, ((RIDE_HEIGHT - away) * 14 - falling) * 0.55));
                    v = new Vec2(v.x, v.y + lift);
                    if (!under.fixed) under.push = under.push.sub(new Vec2(0, Math.max(0, lift) * TORSO_MASS));
                    this.grounded = true;
                    this.jumping = false;
                    this.coyote = COYOTE;
                    floorSpeed = floor.x;
                    accel = under.slick ? 0.06 : GROUND_ACCEL;
                }
            }
        }
        if (!this.grounded && this.coyote > 0) this.coyote -= 1;

        // Running. In the air it steers well, but keeps the speed that a jump, a swing or a throw gave it
        const goal = this.run * RUN_SPEED * (this.carries === 2 ? 0.8 : 1) + floorSpeed;
        if (this.reel > 0) accel *= 0.12;
        if (this.steer > 0) accel *= 0.15;
        if (this.grounded || (this.run > 0 && v.x < goal) || (this.run < 0 && v.x > goal)) {
            v = new Vec2(v.x + Math.min(accel, Math.max(-accel, goal - v.x)), v.y);
        } else if (this.run === 0 && this.reel === 0) {
            v = new Vec2(v.x * 0.96, v.y);
        }

        // Walls: slide down slowly while running at one, and jump off it
        let wall: i32 = 0;
        if (!this.grounded) {
            wall = this.wallAt(at, this.run !== 0 ? (this.run > 0 ? 1 : -1) : this.facing);
            if (wall !== 0 && this.run * wall > 0.3 && v.y < -WALL_SLIDE) v = new Vec2(v.x, -WALL_SLIDE);
        }

        // Jumping
        if (this.buffer > 0 && this.coyote > 0) {
            v = new Vec2(v.x, Math.max(v.y, 0) * 0.2 + JUMP_SPEED);
            this.buffer = 0;
            this.coyote = 0;
            this.rising = 9;
            this.grounded = false;
            this.jumping = true;
            View(() => fx.jump(at.x, at.y - RIDE_HEIGHT));
        } else if (this.buffer > 0 && wall !== 0) {
            v = new Vec2(-wall * WALL_JUMP_X, WALL_JUMP_Y);
            this.buffer = 0;
            this.steer = 9;
            this.jumping = true;
            const x = at.x + wall * 0.3;
            View(() => fx.jump(x, at.y));
        }
        // A short press is a small jump, and falling is quicker than rising
        if (this.jumping && !jump && v.y > 4) {
            v = new Vec2(v.x, v.y * 0.6);
            this.jumping = false;
        }
        if (!this.grounded && v.y < 0) v = new Vec2(v.x, v.y - 0.14);
        body.velocity = Thing.limit(v, 32);

        if (hit) this.act(thing);
        this.swing(at);
        this.bring(thing);

        // Upright, leaning into the run. On a soft spring, so that hits and kicks make it reel
        const lean = Thing.wrap(-this.run * 0.2 - body.angle);
        body.spin = Math.min(18, Math.max(-18, body.spin * 0.76 + lean * 3.6 + twist));
    }

    // ---- Punching

    /** The hit button: uses the item, or punches. Held down, it goes on. */
    act(thing: Thing) {
        const held = this.held;
        if (held !== null) {
            const what: Simulated = held;
            this.punchWay = this.reach;
            if (what instanceof Item) {
                if (what.tossed()) this.fling(thing);
                else if (what.cooldown === 0) what.use();
            } else {
                this.fling(thing);
            }
            return;
        }
        if (this.punchWait > 0) return;
        this.punch = PUNCH_TICKS;
        this.punchWait = PUNCH_COOLDOWN;
        this.punchArm = 1 - this.punchArm;
        this.punchWay = this.reach;
        this.struck.length = 0;
        // Into the punch, so that it reaches somebody who backs off
        if (this.cling === Cling.None) thing.push = thing.push.add(this.punchWay.scale((this.grounded ? 3.5 : 2) * TORSO_MASS));
        const at = thing.at;
        View(() => fx.swing(at.x, at.y));
    }

    /** A punch under way: hits each thing along the arm once. */
    swing(at: Vec2) {
        if (this.punch === 0) return;
        this.punch -= 1;
        if (this.punch < 3) return;
        const way = this.punchWay;
        const from = at.add(new Vec2(0, SHOULDER_Y - 0.1));
        const arm = new Physics2D.CapsuleCollider({ a: Vec2.zero, b: way.scale(PUNCH_REACH), radius: 0.36 });
        for (const other of Physics2D.overlap(arm, from, { mask: STRIKABLE })) {
            if (!(other instanceof Thing) || other.family === this.family || this.struck.includes(other)) continue;
            this.struck.push(other);
            if (this.parried(other, way)) return;
            const push = way.scale(PUNCH_PUSH).add(new Vec2(0, way.y > -0.5 ? PUNCH_PUSH * 0.3 : 0));
            Fighter.strike(other, push, PUNCH_DAMAGE, PUNCH_STUN, this.side, this.family, from.add(way.scale(0.9)));
            const what: Simulated = other;
            if (what instanceof Fighter && this.freeze === 0 && this.cling === Cling.None) {
                this.freeze = FREEZE;
                this.kept = new Vec2(way.x * 2, Math.max(way.y * 2, 1));
            }
        }
    }

    /** Somebody blocks this one's blow: it bounces back on them. */
    parried(other: Thing, way: Vec2): boolean {
        const what: Simulated = other;
        if (!(what instanceof Fighter) || !what.guarding || what.side === this.side) return false;
        this.punch = 0;
        this.poise = 0;
        this.stun = 60;
        this.reel = 24;
        this.twist = way.x * 8;
        if (this.thing !== null) this.thing.push = this.thing.push.add(new Vec2(-way.x * 8, 3));
        const at = other.at;
        View(() => fx.clang(at.x, at.y));
        return true;
    }

    // ---- Carrying

    /** Takes a weapon that lies or falls right here. */
    pick(at: Vec2) {
        let best: Thing | null = null;
        let near = 100.0;
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: PICK_REACH }), at, { mask: L_ITEM })) {
            if (!(other instanceof Thing) || other.holders > 0 || other.settle > 0) continue;
            // One that somebody threw at it is no present
            if (other.lastFamily !== 0 && other.lastFamily !== this.family && other.velocity.length() > 9) continue;
            const what: Simulated = other;
            if (!(what instanceof Item) || !what.wanted()) continue;
            const far = other.at.distance(at);
            if (far >= near) continue;
            near = far;
            best = other;
        }
        if (best !== null) this.seize(best);
    }

    /** A rival can take hold of it: it lies there. */
    helpless(): boolean { return this.poise === 0 && !this.out; }

    /** A rival lies within reach. */
    downed(at: Vec2): boolean {
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: GRAB_REACH }), at, { mask: L_TORSO })) {
            if (!(other instanceof Thing) || other.holders > 0 || other.family === this.family) continue;
            const what: Simulated = other;
            if (what instanceof Fighter && what.side !== this.side && what.helpless() && what.slippery === 0) return true;
        }
        return false;
    }

    /** Takes the best thing within reach: a rival who lies there, an item, a friend, then something. */
    take(at: Vec2) {
        let best: Thing | null = null;
        let score = 0;
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: GRAB_REACH }), at, { mask: HOLDABLE })) {
            if (!(other instanceof Thing) || !other.grippy || other.fixed || other.holders > 0 || other.family === this.family) continue;
            const way = other.at.sub(at);
            const far = way.length();
            // Items from anywhere around, everything else where it aims
            const ahead = far < 0.6 ? 1 : way.dot(this.reach) / far;
            let worth = 10 - far + ahead;
            const what: Simulated = other;
            if (what instanceof Item) {
                worth += 20;
            } else {
                if (what instanceof Fighter) {
                    if (what.slippery > 0 || what.out) continue;
                    if (what.side !== this.side) {
                        // Whoever stands can't be grabbed by a rival
                        if (!what.helpless()) continue;
                        worth += 40;
                    } else {
                        if (ahead < 0.15) continue;
                        worth += 10;
                    }
                } else if (ahead < 0.15) {
                    continue;
                }
            }
            if (worth <= score) continue;
            score = worth;
            best = other;
        }
        if (best !== null) this.seize(best);
    }

    seize(best: Thing) {
        const what: Simulated = best;
        this.carries = 2;
        if (what instanceof Item) {
            what.holder = this;
            this.carries = 1;
        }
        if (what instanceof Fighter) {
            what.letGo();
            what.carrier = this;
            what.wear = 0;
        }
        this.held = best;
        this.seeking = 0;
        this.punchWait = Math.max(this.punchWait, 8);
        best.holders = 1;
        best.with = -this.family;
        best.settle = 0;
        best.lastFamily = this.family;
        best.lastSide = this.side;
        const from = best.at;
        View(() => fx.grab(from.x, from.y));
    }

    /** Keeps what it carries at the end of its arms. Strong, but not through walls. */
    bring(thing: Thing) {
        const held = this.held;
        if (held === null || this.carries !== 2) return;
        const goal = thing.at.add(new Vec2(this.reach.x * CARRY_REACH, this.reach.y * CARRY_REACH + SHOULDER_Y + 0.12));
        const way = goal.sub(held.at);
        if (way.length() > 2.2) {
            this.letGo();
            return;
        }
        const speed = thing.velocity.add(Thing.limit(way.scale(18), 16));
        const change = Thing.limit(speed.sub(held.velocity).scale(0.6), 5);
        held.push = held.push.add(new Vec2(change.x, change.y + 0.42).scale(held.mass));
    }

    /** Puts down what it carries. */
    letGo() {
        const held = this.held;
        this.held = null;
        this.carries = 0;
        if (held === null) return;
        this.grabWait = 14;
        held.holders = 0;
        held.with = 0;
        held.settle = 22;
        const what: Simulated = held;
        if (what instanceof Item) what.holder = null;
        if (what instanceof Fighter) what.carrier = null;
    }

    /** Throws what it carries. */
    fling(thing: Thing) {
        const held = this.held;
        if (held === null) return;
        const way = this.reach;
        this.letGo();
        const what: Simulated = held;
        let speed = THROW_SPEED;
        if (what instanceof Item) {
            speed = THROW_SPEED * 1.2;
            what.thrown();
        } else if (what instanceof Fighter) {
            // A friend flies on their own feet. A rival tumbles, and hurts whatever they hit
            what.slippery = 45;
            what.reel = 26;
            if (what.side !== this.side) {
                speed = HURL_SPEED;
                what.poise = 0;
                what.stun = HURL_TICKS;
                what.flung = 70;
            }
        } else {
            speed = Math.min(THROW_SPEED, THROW_SPEED / Math.sqrt(Math.max(0.6, held.mass)));
        }
        const goal = thing.velocity.scale(0.4).add(way.scale(speed)).add(new Vec2(0, 1.5));
        held.push = goal.sub(held.velocity).scale(held.mass);
        this.punch = 8;
        this.punchWay = way;
        this.struck.length = 0;
        this.struck.push(held);
        this.punchWait = 14;
        const at = held.at;
        View(() => fx.swing(at.x, at.y));
    }

    // ---- Climbing

    /** Which side a wall to jump off is on: `first` if there is one on both, 0 for none. */
    wallAt(at: Vec2, first: i32): i32 {
        if (Fighter.wallOn(at, first)) return first;
        return Fighter.wallOn(at, -first) ? -first : 0;
    }

    static wallOn(at: Vec2, side: i32): boolean {
        const wall = Physics2D.cast(new Physics2D.CircleCollider({ radius: 0.12 }), at, at.add(new Vec2(side * WALL_REACH, 0)), { mask: L_WORLD });
        if (wall === null || Math.abs(wall.normal.x) < 0.7) return false;
        const what = wall.entity;
        return what instanceof Thing && what.grippy;
    }

    /** Takes hold of a rope, a wall or something overhead. */
    hook(at: Vec2) {
        const hands = at.add(new Vec2(this.reach.x * 0.4, SHOULDER_Y + 0.2 + this.reach.y * 0.4));
        let near = 100.0;
        let link: Thing | null = null;
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: 0.75 }), hands, { mask: L_ROPE })) {
            if (!(other instanceof Thing)) continue;
            const far = other.at.distance(hands);
            if (far >= near) continue;
            near = far;
            link = other;
        }
        if (link !== null) {
            this.cling = Cling.Rope;
            this.link = link;
            this.along = 0;
            this.tie();
        } else {
            const side = this.wallAt(at, this.run !== 0 ? (this.run > 0 ? 1 : -1) : this.facing);
            if (side !== 0) {
                this.cling = Cling.Wall;
                this.clingSide = side;
            } else if (Fighter.above(at) > 0) {
                this.cling = Cling.Ceiling;
            }
        }
        if (this.cling === Cling.None) return;
        this.clingAt = hands;
        View(() => fx.grab(hands.x, hands.y));
    }

    /** How far overhead something to hang from is, 0 for nothing. */
    static above(at: Vec2): number {
        const roof = Physics2D.cast(new Physics2D.CircleCollider({ radius: 0.1 }), at, at.add(new Vec2(0, HANG + 0.3)), { mask: 3 });
        if (roof === null || roof.normal.y > -0.6) return 0;
        const what = roof.entity;
        return what instanceof Thing && what.grippy ? roof.fraction * (HANG + 0.3) + 0.1 : 0;
    }

    climbing(): boolean { return this.cling !== Cling.None; }

    /** Its new velocity. */
    climb(v: Vec2, at: Vec2, move: Vec2): Vec2 {
        if (this.cling === Cling.Wall) {
            const side = this.clingSide;
            const wall = Physics2D.cast(new Physics2D.CircleCollider({ radius: 0.12 }), at, at.add(new Vec2(side * (WALL_REACH + 0.2), 0)), { mask: L_WORLD });
            const what = wall !== null ? wall.entity : null;
            if (wall === null || !(what instanceof Thing) || !what.grippy) {
                this.unhook();
                this.grabWait = 16;
                if (move.y <= 0.2) return v;
                // Over the top, onto it
                this.rising = 8;
                return new Vec2(side * 4, 8.5);
            }
            const gap = wall.fraction * (WALL_REACH + 0.2) + 0.12;
            this.clingAt = new Vec2(at.x + side * gap, at.y + 0.45);
            return new Vec2(what.velocity.x + side * (gap - 0.32) * 18, what.velocity.y + move.y * CLIMB_SPEED);
        }
        if (this.cling === Cling.Ceiling) {
            const gap = Fighter.above(at);
            if (gap === 0) {
                this.unhook();
                return v;
            }
            const roof = Physics2D.raycast(at, at.add(new Vec2(0, HANG + 0.4)), { mask: 3 });
            const what = roof !== null ? roof.entity : null;
            let floor = Vec2.zero;
            if (what instanceof Thing) {
                floor = what.velocity;
                // Up through a ledge
                if (move.y > 0.5 && what.ledge) {
                    this.unhook();
                    this.grabWait = 26;
                    this.rising = 12;
                    return new Vec2(move.x * 3, 12);
                }
            }
            this.clingAt = new Vec2(at.x, at.y + gap);
            // Not off the end of it
            const end = Math.abs(move.x) > 0.1 && Fighter.above(at.add(new Vec2(move.x > 0 ? 0.25 : -0.25, 0))) === 0;
            return new Vec2(floor.x + (end ? 0 : move.x * CLIMB_SPEED), floor.y + (gap - HANG) * 14);
        }
        const link = this.link;
        if (link === null) {
            this.unhook();
            return v;
        }
        if (Math.abs(move.y) > 0.3) this.shin(link, move.y > 0 ? 1 : -1);
        if (this.link !== null) this.clingAt = this.link.at.add(Thing.turn(new Vec2(0, this.along), this.link.angle));
        // Kicking makes it swing
        return v.add(new Vec2(move.x * 0.3, 0));
    }

    /** Up or down the rope, from one link to the next. */
    shin(link: Thing, way: i32) {
        this.along += way * CLIMB_SPEED / 60;
        if (Math.abs(this.along) > 0.2) {
            const end = link.at.add(Thing.turn(new Vec2(0, way * 0.4), link.angle));
            let near = 0.25;
            let next: Thing | null = null;
            for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: 0.12 }), end, { mask: L_ROPE })) {
                if (!(other instanceof Thing) || other === link) continue;
                const far = other.at.distance(end);
                if (far >= near) continue;
                near = far;
                next = other;
            }
            if (next === null) {
                this.along = way * 0.2;
                return;
            }
            this.link = next;
            this.along = -way * 0.2;
        }
        this.tie();
    }

    /** Ties the hands to where they hold the rope. */
    tie() {
        const link = this.link;
        if (this.grip !== null) this.grip.destroy();
        this.grip = null;
        if (link === null) return;
        this.grip = Physics2D.distanceJoint(this, link, {
            anchorA: new Vec2(0, 0.55), anchorB: new Vec2(0, this.along), length: 0.05, enableSpring: true, hertz: 7, dampingRatio: 0.9,
            collideConnected: false,
        });
    }

    unhook() {
        this.cling = Cling.None;
        this.link = null;
        if (this.grip !== null) this.grip.destroy();
        this.grip = null;
    }

    /** Jumps off what it climbs on. */
    leap(v: Vec2, at: Vec2): Vec2 {
        let next = new Vec2(v.x, 2);
        if (this.cling === Cling.Wall) {
            next = new Vec2(-this.clingSide * WALL_JUMP_X, WALL_JUMP_Y);
            this.steer = 9;
        } else if (this.cling === Cling.Rope) {
            next = new Vec2(v.x * 1.15 + this.run * 3, Math.max(v.y, 0) + JUMP_SPEED * 0.85);
        }
        this.unhook();
        this.buffer = 0;
        this.grabWait = 16;
        this.jumping = true;
        View(() => fx.jump(at.x, at.y));
        return next;
    }

    // ---- Being hit

    @on(Struck) hurt(e: Struck, thing: Thing) {
        // Whoever lies there is shoved a little. To get rid of them, somebody has to come and throw them
        const push = e.push.scale(this.poise === 0 && !this.out ? 0.4 : 1);
        const friendly = e.side >= 0 && e.side === this.side;
        if (this.out) {
            thing.push = thing.push.add(push);
            return;
        }
        // A friend's hit pushes and doesn't hurt
        if (friendly) {
            thing.push = thing.push.add(e.push.scale(0.6));
            this.reel = 8;
            return;
        }
        if (this.guarding && e.side >= 0) {
            thing.push = thing.push.add(e.push.scale(0.3));
            const spot = e.at;
            View(() => fx.clang(spot.x, spot.y));
            return;
        }
        if (e.lethal) {
            this.out = true;
            this.freeze = FREEZE * 2;
            this.kept = Thing.limit(push.scale(1 / TORSO_MASS), 30);
            if (this.carrier !== null) this.carrier.letGo();
            const spot = e.at;
            const tint = this.tint;
            View(() => fx.knockout(spot.x, spot.y, tint));
            return;
        }
        this.calm = 0;
        this.flash = 6;
        const spot = e.at;
        const force = push.length();
        View(() => fx.hit(spot.x, spot.y, force));
        if (this.poise === 0 || this.steady > 0) {
            thing.push = thing.push.add(push);
            return;
        }
        this.poise = Math.max(0, this.poise - e.damage);
        const over = this.poise === 0;
        if (over) this.stun = DOWN_TICKS;
        else if (e.stun > this.stun) this.stun = e.stun;
        this.reel = Math.max(this.reel, e.stun > 0 ? e.stun + 10 : 4);
        this.twist = Math.min(16, Math.max(-16, -push.x * 0.9));
        if (e.damage >= HEAVY || over) {
            this.freeze = over ? FREEZE * 2 : FREEZE;
            // Whoever goes down drops near the spot, so that somebody can get to them
            this.kept = Thing.limit(thing.velocity.scale(0.2).add(push.scale(1 / TORSO_MASS)), over ? 6.5 : 30);
        } else {
            // Bullets push, but never take the controls away
            thing.push = thing.push.add(push);
        }
    }

    @on(Physics2D.Touched) touched(e: Physics2D.Touched, thing: Thing) {
        const other = e.other;
        if (!(other instanceof Thing) || !other.deadly || this.out) return;
        this.send(Struck, {
            lethal: true, push: thing.velocity.scale(-0.7), at: thing.at, stun: 0, side: -1,
        });
    }

    /** Something flew into it, or somebody threw it at a wall. */
    @on(Physics2D.Hit) slammed(e: Physics2D.Hit, thing: Thing) {
        const other = e.other;
        if (!(other instanceof Thing) || other.deadly || this.out || this.carrier !== null) return;
        if (other.fixed) {
            if (this.flung === 0 || e.speed < 8) return;
            this.flung = 0;
            this.send(Struck, { damage: 0, push: new Vec2(0, 3), at: e.point, stun: 16, side: -1 });
            return;
        }
        if (e.speed < 9 || other.lastFamily === 0 || other.lastFamily === this.family || other.velocity.length() < thing.velocity.length() * 0.6) return;
        // Running into each other is nothing. Somebody who was hit or thrown is a missile
        const what: Simulated = other;
        if (what instanceof Fighter && !what.limp) return;
        const push = Thing.limit(other.velocity.scale(0.5 * Math.min(1.5, other.mass)), 10);
        this.send(Struck, { damage: Math.min(100, e.speed * 4), push, at: e.point, stun: 14, side: other.lastSide });
    }

    // ---- Bots

    /** The way to the nearest rival, zero for nobody. */
    look(thing: Thing): Vec2 {
        let near = 1000.0;
        let way = Vec2.zero;
        for (const other of Fighter.findAll()) {
            if (other.out || other.side === this.side || other.family === this.family || other.thing === null) continue;
            const to = other.thing.at.sub(thing.at);
            const far = to.length();
            if (far >= near) continue;
            near = far;
            way = to;
        }
        return way;
    }

    /** The way to the nearest rival who lies there, zero for nobody. */
    prey(thing: Thing): Vec2 {
        let near = 8.0;
        let way = Vec2.zero;
        for (const other of Fighter.findAll()) {
            if (!other.helpless() || other.side === this.side || other.carrier !== null || other.thing === null) continue;
            const to = other.thing.at.sub(thing.at);
            if (to.length() >= near || Math.abs(to.y) > 3 || !Fighter.floorAt(thing.at, to.x)) continue;
            near = to.length();
            way = to;
        }
        return way;
    }

    /** How far the nearest edge is, to the left or right. */
    edge(thing: Thing): number {
        for (let i: i32 = 1; i < 14; i++) {
            if (!Fighter.deepAt(thing.at, i)) return i;
            if (!Fighter.deepAt(thing.at, -i)) return -i;
        }
        return this.facing * 14;
    }

    /** What a bot without a weapon goes for: a weapon that is nearer than the rival. */
    wish(thing: Thing, rival: Vec2): Vec2 {
        let near = rival.lengthSq() > 0 ? rival.length() + 1 : 1000.0;
        let way = rival;
        for (const item of Item.findAll()) {
            if (item.holder !== null || !item.wanted()) continue;
            const to = item.place.sub(thing.at);
            // Not after one that falls beside the arena
            if (to.length() >= near || !Fighter.floorAt(thing.at, to.x)) continue;
            near = to.length();
            way = to;
        }
        return way;
    }

    /** How near a rival has to be for a bot to hit. */
    botRange(): number {
        const held = this.held;
        if (held === null) return 1.45;
        const what: Simulated = held;
        return what instanceof Item ? what.range() : 4;
    }

    botMove(thing: Thing, goal: Vec2, range: number): Vec2 {
        // Backs off for a moment now and then, or it would never miss
        const shy = (this.age + this.tint * 53) % 130 < 40 || (range > 4 && goal.length() < 4) ? -1 : 1;
        let run: number = Math.abs(goal.x) > Math.min(5, range * 0.6) || shy < 0 ? (goal.x > 0 ? shy : -shy) * 0.7 : 0;
        // Not over an edge it couldn't jump: stops there
        if (this.grounded && run !== 0 && !Fighter.floorAt(thing.at, run * 0.9) && !Fighter.floorAt(thing.at, run * 5.5)) run = 0;
        // In the air it steers to where it can land: ahead if there's something, else back
        if (!this.grounded) {
            const ahead: i32 = thing.velocity.x > 0 ? 1 : -1;
            const behind: i32 = thing.velocity.x > 0 ? -1 : 1;
            const here = Fighter.deepAt(thing.at, 0);
            const on = Fighter.landing(thing.at, ahead);
            const back = Fighter.landing(thing.at, behind);
            if (!here) run = on <= back ? ahead : behind;
            else if (run !== 0 && !Fighter.deepAt(thing.at, run * 2) && Fighter.landing(thing.at, run > 0 ? 1 : -1) > 6) run = 0;
        }
        return new Vec2(run, goal.y < -1.6 && Math.abs(goal.x) < 1.5 ? -1 : 0);
    }

    botJump(thing: Thing, goal: Vec2, run: number): boolean {
        if (!this.grounded) {
            // Holds on for the whole height, and jumps again off a wall
            if (this.jumping) return true;
            return run !== 0 && this.age % 14 === 0;
        }
        if (this.heldJump) return false;
        if (run !== 0 && !Fighter.floorAt(thing.at, run * 0.9)) return true;
        if (run !== 0 && Fighter.wallOn(thing.at.add(new Vec2(0, -0.5)), run > 0 ? 1 : -1)) return true;
        return goal.y > 1.3 && this.age % 40 === 0;
    }

    static floorAt(at: Vec2, ahead: number): boolean { return Fighter.floorWithin(at, ahead, 3.5); }

    /** The same from high up: somebody who falls there lands. */
    static deepAt(at: Vec2, ahead: number): boolean { return Fighter.floorWithin(at, ahead, 9); }

    /** How far the next place to land is to one side, 100 for none. */
    static landing(at: Vec2, way: i32): number {
        for (let i: i32 = 1; i < 8; i++) {
            if (Fighter.deepAt(at, i * way)) return i;
        }
        return 100;
    }

    static floorWithin(at: Vec2, ahead: number, deep: number): boolean {
        const from = at.add(new Vec2(ahead, 0));
        const floor = Physics2D.raycast(from, from.add(new Vec2(0, -deep)), { mask: 7 });
        if (floor === null) return false;
        const what = floor.entity;
        return what instanceof Thing && !what.deadly;
    }

    /** Takes it out of the match. */
    remove() {
        this.letGo();
        this.unhook();
        if (this.carrier !== null) this.carrier.letGo();
        this.destroy();
    }

    /** A new fighter standing at `at`. */
    static make(owner: PlayerID, seat: i32, side: i32, tint: i32, dummy: boolean, at: Vec2): Fighter {
        Round.families += 1;
        const family = Round.families;
        const made = Stickman.spawn({
            fighter: { side, tint, seat, dummy, family, facing: at.x > 0 ? -1 : 1 },
            body: { position: at, group: -family }, owner,
        });
        return made.fighter;
    }
}

export const Stickman = defineEntity({
    fighter: Fighter,
    thing: Thing,
    body: new Physics2D.Body({ layer: L_TORSO, mask: 45 }), // World, props, torsos and items
    trunk: new Physics2D.CapsuleCollider({ a: new Vec2(0, -0.28), b: new Vec2(0, 0.28), radius: 0.24, density: 1.45, friction: 0.35 }),
    head: new Physics2D.CircleCollider({ radius: HEAD_RADIUS, offset: new Vec2(0, HEAD_Y), density: 1.2, friction: 0.35 }),
});
