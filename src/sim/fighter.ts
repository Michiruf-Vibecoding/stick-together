// A stickman: a torso that floats on a spring where its legs would be, and two hands on the ends of rope-like arms.
// One force does everything the arms do: it pulls the hand to where the player aims, and the body the other way. With a
// free hand that is reaching. With a hand that holds on, it is climbing, swinging and lifting.
import {
    after, defineEntity, Events, MatchEvent, on, Physics2D, simulate, Simulated, Stages, Vec2, View,
    type EntityHandle, type i32, type PlayerID,
} from "@purrnet/cheetah";
import { fx } from "../view/fx.js";
import { Controls } from "./controls.js";
import { Phase, Round } from "./round.js";
import { Thing } from "./thing.js";
import {
    AIR_ACCEL, ARM_FORCE, ARM_LENGTH, COYOTE, FULL_HEALTH, GRABBABLE, GRIP_REACH, GROUND_ACCEL, HAND_MASS, HAND_RADIUS,
    HEAD_RADIUS, HEAD_Y, HOP_SPEED, ITEM_MEETS, JUMP_BUFFER, JUMP_SPEED, L_HAND, L_TORSO, PUNCH_COOLDOWN, PUNCH_DAMAGE, PUNCH_PUSH,
    PUNCH_TICKS, RIDE_HEIGHT, RIVAL_HOLD, RUN_SPEED, SHOULDER_Y, STANDABLE, STRIKABLE, STRUGGLE_STEP, SWING_ACCEL,
    TORSO_MASS,
} from "./tuning.js";

/** Something hit a fighter. */
export class Struck extends MatchEvent {
    damage = 0;
    push = Vec2.zero;
    at = Vec2.zero;
    /** Ticks the fighter goes limp. */
    stun: i32 = 0;
    /** The side that did it: -1 for the level. */
    side: i32 = -1;
}

/** What a hand can hold and use: a bat, a blaster, a bomb. Each kind is a class of its own in items.ts. */
export abstract class Item extends Simulated {
    hand: Hand | null = null;
    /** Where it is. */
    place = Vec2.zero;
    /** Ticks until it can be used again. */
    cooldown: i32 = 0;
    /** Ticks it stays out of its last holder's way. */
    settle: i32 = 0;

    /** Its holder pressed the button. */
    abstract use(): void;
    /** How far it's turned from where the arm points, in radians. */
    abstract tilt(): number;

    @on(Events.EarlySpawned) made(thing: Thing) { thing.mass = 0.3; }

    @simulate carry(body: Physics2D.Body) {
        this.place = body.position;
        if (this.cooldown > 0) this.cooldown -= 1;
        const hand = this.hand;
        if (hand !== null && hand.fighter !== null) {
            const fighter = hand.fighter;
            body.group = -fighter.family;
            this.settle = 24;
            const aim = fighter.aim;
            const point = aim.lengthSq() > 0.01 ? Math.atan2(aim.y, aim.x) : (fighter.facing > 0 ? -0.6 : 3.7415926);
            const side = fighter.facing > 0 ? 1 : -1;
            const off = Thing.wrap(point + this.tilt() * side - body.angle);
            body.spin = Math.min(40, Math.max(-40, off * 30));
        } else if (this.settle > 0) {
            this.settle -= 1;
            if (this.settle === 0) body.group = 0;
        }
        // Only a flying one hits fighters. One that lies around would prop them up
        const flies = hand === null && body.velocity.lengthSq() > 16;
        body.mask = flies ? ITEM_MEETS : ITEM_MEETS - L_TORSO;
        if (hand === null && this.place.y < Round.floor) this.destroy();
    }
}

export class Hand extends Simulated {
    fighter: Fighter | null = null;
    right = false;

    /** The joint to what it holds. */
    grip: EntityHandle | null = null;
    held: Thing | null = null;
    holding = false;
    /** It holds something that carries its weight: the world, a ledge, a rope. */
    anchored = false;
    /** ...a rope, which gives way. */
    swings = false;
    /** The fighter it holds. */
    victim: Fighter | null = null;
    /** How worn a hold on a rival is. */
    wear: i32 = 0;
    /** Ticks until it can hold on again. */
    cooldown: i32 = 0;
    /** From the shoulder to the hand: how the arm stays while it carries the body and the other hand reaches. */
    pose = Vec2.zero;

    /** Ticks left of a punch, and what it has hit already. */
    punch: i32 = 0;
    struck: Simulated[] = [];

    @on(Events.Spawned) attach() {
        const fighter = this.fighter;
        if (fighter === null) return;
        if (this.right) fighter.right = this;
        else fighter.left = this;
        Physics2D.distanceJoint(fighter, this, {
            anchorA: new Vec2(0, SHOULDER_Y), length: 0.5, minLength: 0, maxLength: ARM_LENGTH, enableLimit: true,
            enableSpring: true, hertz: 0.01, collideConnected: false,
        });
    }

    /** Lets go. */
    drop() {
        if (!this.holding) return;
        if (this.grip !== null) this.grip.destroy();
        this.grip = null;
        const held = this.held;
        if (held !== null) {
            held.holders -= 1;
            const what: Simulated = held;
            if (what instanceof Item) what.hand = null;
        }
        this.held = null;
        this.victim = null;
        this.holding = false;
        this.anchored = false;
        this.wear = 0;
        this.cooldown = 10;
    }

    @simulate @after(() => Fighter.prototype.step) work(body: Physics2D.Body, thing: Thing) {
        const fighter = this.fighter;
        if (fighter === null || fighter.thing === null) return;
        const torso = fighter.thing;
        const limp = fighter.limp;
        if (this.cooldown > 0) this.cooldown -= 1;

        const at = body.position;
        const middle = torso.at;
        const up = Thing.turn(new Vec2(0, SHOULDER_Y), torso.angle);
        const shoulder = new Vec2(middle.x + up.x, middle.y + up.y);
        const wants = this.right ? fighter.gripRight : fighter.gripLeft;
        const act = this.right ? fighter.act === 2 : fighter.act === 1;

        // Let go: the player did, or what it held is gone, or got free
        if (this.holding) {
            let keep = wants && !limp && this.held !== null;
            if (this.victim !== null && !this.victim.out) {
                const victim = this.victim;
                const rival = victim.side !== fighter.side;
                if (rival) this.wear += 1;
                if (victim.wriggledHit || (rival && victim.wriggledJump)) this.wear += STRUGGLE_STEP;
                if (this.wear > RIVAL_HOLD) {
                    keep = false;
                    victim.slippery = 40;
                }
            }
            if (!keep) this.drop();
        }

        // Use it, throw it or punch
        if (act && !limp) {
            const held = this.held;
            if (this.holding && held !== null) {
                const what: Simulated = held;
                if (what instanceof Item) {
                    if (what.cooldown === 0) what.use();
                } else if (!held.fixed && !this.anchored) {
                    const way = fighter.aim.lengthSq() > 0.01 ? fighter.aim.normalized() : new Vec2(fighter.facing, 0.4);
                    const speed = Math.min(17, 15 / Math.sqrt(Math.max(0.5, held.mass)));
                    held.push = held.push.add(way.scale(speed * held.mass));
                    torso.push = torso.push.sub(way.scale(Math.min(3, speed * held.mass * 0.2)));
                    if (this.victim !== null) {
                        this.victim.reel = 40;
                        this.victim.slippery = 20;
                    }
                    // The other hand lets go too, or it would hold back what flies
                    const other = this.right ? fighter.left : fighter.right;
                    if (other !== null && other.held === held) {
                        other.drop();
                        other.cooldown = 25;
                    }
                    this.drop();
                    this.cooldown = 25;
                    View(() => fx.swing(at.x, at.y));
                }
            } else if (this.punch === 0) {
                this.punch = PUNCH_TICKS;
                this.struck.length = 0;
                View(() => fx.swing(at.x, at.y));
            }
        }
        // Hold on to what is there
        if (wants && !this.holding && !limp && this.cooldown === 0 && this.punch === 0) this.reach(at, thing);

        // A punch: the hand flies out, and hits each thing once
        if (this.punch > 0) {
            this.punch -= 1;
            const way = fighter.punchWay;
            const from = at;
            // All along the arm, so that somebody close isn't missed
            const arm = new Physics2D.CapsuleCollider({ a: Vec2.zero, b: shoulder.sub(at).scale(0.85), radius: 0.26 });
            for (const other of Physics2D.overlap(arm, from, { mask: STRIKABLE })) {
                if (!(other instanceof Thing) || other.family === fighter.family || this.struck.includes(other)) continue;
                this.struck.push(other);
                Fighter.strike(other, way.scale(PUNCH_PUSH), PUNCH_DAMAGE, 0, fighter.side, fighter.family, from);
            }
        }

        // The arm
        body.gravityScale = limp || this.holding ? 1 : 0;
        if (limp) return;
        const aim = this.punch > 0 ? fighter.punchWay : fighter.aim;
        const relaxed = aim.lengthSq() < 0.02;
        if (this.anchored && relaxed) return; // Hangs on a stretched arm
        const spread = this.right ? 0.09 : -0.09;
        let goal = new Vec2(shoulder.x + (this.right ? 0.3 : -0.3), shoulder.y - 0.62);
        if (!relaxed) {
            goal = new Vec2(shoulder.x + aim.x * ARM_LENGTH - aim.y * spread, shoulder.y + aim.y * ARM_LENGTH + aim.x * spread);
        }
        let firm = false;
        if (this.anchored) {
            // Both arms go where the player aims. While the free one reaches up, this one must not push the body back down
            const arm = at.sub(shoulder);
            const other = this.right ? fighter.left : fighter.right;
            if (other !== null && !other.holding && aim.y > 0) {
                // Hanging, it only keeps its length, so that it can still swing. Pulled up beside the hand, it stays there
                firm = this.pose.y < 0.45 && !this.swings;
                if (firm) goal = shoulder.add(this.pose);
                else goal = arm.lengthSq() > 0.0001 ? shoulder.add(arm.normalized().scale(this.pose.length())) : shoulder;
            } else {
                this.pose = Thing.limit(arm, ARM_LENGTH);
            }
        }
        const error = goal.sub(at);
        const moving = thing.velocity.sub(torso.velocity);
        let force = Vec2.zero;
        if (this.anchored) {
            // Pulling itself: firm along the arm, loose across it, so that a swing keeps its swing
            const arm = at.sub(shoulder);
            const along = arm.lengthSq() > 0.0001 ? arm.normalized() : new Vec2(0, 1);
            const slide = along.scale(moving.dot(along));
            force = error.scale(150).sub(slide.scale(9)).sub(moving.sub(slide).scale(firm ? 9 : 1.6));
        } else if (this.holding && this.held !== null) {
            force = error.scale(170 + 130 * this.held.mass).sub(moving.scale(14 + 9 * this.held.mass));
        } else {
            force = error.scale(this.punch > 0 ? 600 : 210).sub(moving.scale(this.punch > 0 ? 5 : 6.5));
        }
        const pull = Thing.limit(force, this.punch > 0 ? 190 : ARM_FORCE).scale(1 / 60);
        thing.push = thing.push.add(pull);
        torso.push = torso.push.sub(pull);
    }

    /** Takes hold of the best thing under the hand. */
    reach(at: Vec2, own: Thing) {
        const fighter = this.fighter;
        if (fighter === null) return;
        let best: Thing | null = null;
        let score: i32 = 0;
        for (const other of Physics2D.overlap(new Physics2D.CircleCollider({ radius: GRIP_REACH }), at, { mask: GRABBABLE })) {
            if (!(other instanceof Thing) || !other.grippy || other.family === fighter.family) continue;
            let worth: i32 = other.fixed ? 1 : other.rope ? 2 : 3;
            const what: Simulated = other;
            if (what instanceof Item) {
                if (what.hand !== null) continue;
                worth = 5;
            }
            if (what instanceof Fighter) {
                if (what.slippery > 0) continue;
                worth = 4;
            }
            if (worth <= score) continue;
            score = worth;
            best = other;
        }
        if (best === null) return;

        const what: Simulated = best;
        const from = best.at;
        let anchor = Thing.turn(new Vec2(at.x - from.x, at.y - from.y), -best.angle);
        if (what instanceof Item) {
            what.hand = this;
            anchor = new Vec2(-0.3, 0); // Every item has its handle there
        }
        if (what instanceof Fighter) this.victim = what;
        this.held = best;
        this.holding = true;
        this.anchored = best.fixed || best.rope;
        this.wear = 0;
        this.swings = best.rope;
        if (fighter.thing !== null) this.pose = Thing.limit(at.sub(fighter.thing.at).sub(new Vec2(0, SHOULDER_Y)), ARM_LENGTH);
        best.holders += 1;
        best.lastFamily = fighter.family;
        best.lastSide = fighter.side;
        this.grip = Physics2D.hingeJoint(this, best, { anchorB: anchor, collideConnected: false });
        View(() => fx.grab(at.x, at.y));
    }
}

export class Fighter extends Simulated {
    /** Who it is: a side, a color and a name's owner. Given as it's made (director.ts). */
    side: i32 = 0;
    tint: i32 = 0;
    seat: i32 = 0;
    /** Nobody plays it: a practice dummy. */
    dummy = false;
    family: i32 = 0;

    thing: Thing | null = null;
    left: Hand | null = null;
    right: Hand | null = null;

    health = 100;
    /** Ticks it still lies limp. */
    stun: i32 = 0;
    /** Knocked out, for this round or until it is back. */
    out = false;
    limp = false;
    /** Ticks it can hardly steer, after a hit or a throw. */
    reel: i32 = 0;
    /** Ticks nobody can take hold of it, after it got free. */
    slippery: i32 = 0;

    // This tick's input, read once here and used by the hands
    run = 0;
    aim = Vec2.zero;
    gripLeft = false;
    gripRight = false;
    wriggledJump = false;
    wriggledHit = false;
    /** The hand that acts this tick: 1 the left, 2 the right, 0 none. */
    act: i32 = 0;
    punchWay = Vec2.zero;

    heldJump = false;
    heldHit = false;
    facing: i32 = 1;
    grounded = false;
    hanging = false;
    coyote: i32 = 0;
    buffer: i32 = 0;
    /** Ticks after a jump in which the ground doesn't pull it back. */
    rising: i32 = 0;
    hop: i32 = 0;
    punchWait: i32 = 0;
    lastHand: i32 = 0;
    age: i32 = 0;

    /** Hits anything: a fighter is hurt, everything else only gets the push. */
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
        thing.family = this.family;
        thing.mass = TORSO_MASS + HAND_MASS * 2;
    }

    @simulate step(pads: Controls, body: Physics2D.Body, thing: Thing) {
        this.age += 1;
        let move = Vec2.zero;
        let aim = Vec2.zero;
        let jump = false;
        let hit = false;
        let left = false;
        let right = false;
        if (this.dummy) {
            // Struggles now and then when somebody holds it
            jump = thing.holders > 0 && this.age % 90 === 0;
        } else if (this.seat === 0) {
            move = pads.move0; aim = pads.aim0; jump = pads.jump0; hit = pads.hit0; left = pads.left0; right = pads.right0;
        } else if (this.seat === 1) {
            move = pads.move1; aim = pads.aim1; jump = pads.jump1; hit = pads.hit1; left = pads.left1; right = pads.right1;
        } else if (this.seat === 2) {
            move = pads.move2; aim = pads.aim2; jump = pads.jump2; hit = pads.hit2; left = pads.left2; right = pads.right2;
        } else {
            move = pads.move3; aim = pads.aim3; jump = pads.jump3; hit = pads.hit3; left = pads.left3; right = pads.right3;
        }
        const pressedJump = jump && !this.heldJump;
        const pressedHit = hit && !this.heldHit;
        this.heldJump = jump;
        this.heldHit = hit;
        const waiting = Round.phase === Phase.Countdown;
        this.wriggledJump = pressedJump;
        this.wriggledHit = pressedHit;
        this.run = waiting ? 0 : Math.min(1, Math.max(-1, move.x));
        this.aim = Thing.limit(aim, 1);
        this.gripLeft = left && !waiting;
        this.gripRight = right && !waiting;
        if (this.aim.x > 0.1) this.facing = 1;
        else if (this.aim.x < -0.1) this.facing = -1;
        else if (this.aim.lengthSq() < 0.02 && this.run !== 0) this.facing = this.run > 0 ? 1 : -1;

        if (this.stun > 0) this.stun -= 1;
        if (this.reel > 0) this.reel -= 1;
        if (this.slippery > 0) this.slippery -= 1;
        if (this.punchWait > 0) this.punchWait -= 1;
        if (this.hop > 0) this.hop -= 1;
        if (this.rising > 0) this.rising -= 1;
        this.limp = this.out || this.stun > 0;
        this.act = 0;
        this.hanging = (this.left !== null && this.left.anchored) || (this.right !== null && this.right.anchored);

        if (this.limp) {
            this.grounded = false;
            body.angularDamping = 1.5;
            return;
        }

        // Which hand acts: one that holds something loose, else a free one, in turns
        if (pressedHit && !waiting) this.choose();

        const at = body.position;
        let v = body.velocity;

        // The ground: a spring under the torso, where the legs would be. What it stands on feels it too
        const length = RIDE_HEIGHT + 0.2;
        const through = v.y > 1.5 || move.y < -0.6;
        const ground = Physics2D.cast(new Physics2D.CircleCollider({ radius: 0.15 }), at, at.add(new Vec2(0, -length)),
            { ignore: this, mask: through ? STANDABLE - 2 : STANDABLE });
        this.grounded = false;
        let accel = this.hanging ? SWING_ACCEL : AIR_ACCEL;
        let floorSpeed = 0;
        if (ground !== null && ground.normal.y > 0.45 && this.rising === 0) {
            const under = ground.entity;
            const away = ground.fraction * length + 0.15;
            if (under instanceof Thing && away < RIDE_HEIGHT + 0.12) {
                if (under.deadly) {
                    this.send(Struck, { damage: 1000, push: new Vec2(0, 9), at: ground.point, stun: 0, side: -1 });
                }
                const floor = under.velocity;
                const falling = v.y - floor.y;
                if (under.bouncy && falling < -2) {
                    v = new Vec2(v.x, floor.y + Math.min(19, 3 - falling));
                    this.rising = 10;
                    View(() => fx.bounce(at.x, at.y - RIDE_HEIGHT));
                } else if (!this.hanging || away < RIDE_HEIGHT) {
                    if (falling < -9) View(() => fx.land(at.x, at.y - RIDE_HEIGHT));
                    const lift = Math.min(3.2, Math.max(-0.5, ((RIDE_HEIGHT - away) * 14 - falling) * 0.55));
                    v = new Vec2(v.x, v.y + lift);
                    if (!under.fixed) under.push = under.push.sub(new Vec2(0, Math.max(0, lift) * TORSO_MASS));
                    this.grounded = true;
                    this.coyote = COYOTE;
                    floorSpeed = floor.x;
                    accel = under.slick ? 0.09 : GROUND_ACCEL;
                }
            }
        }
        if (!this.grounded && this.coyote > 0) this.coyote -= 1;

        // Running. In the air it steers, but never slows down what a swing or a throw gave it
        const goal = this.run * RUN_SPEED + floorSpeed;
        if (this.reel > 0) accel *= 0.12;
        if (this.grounded || (this.run > 0 && v.x < goal) || (this.run < 0 && v.x > goal)) {
            v = new Vec2(v.x + Math.min(accel, Math.max(-accel, goal - v.x)), v.y);
        }

        // Jumping, and a hop up from a hold
        if (pressedJump && !waiting) this.buffer = JUMP_BUFFER;
        else if (this.buffer > 0) this.buffer -= 1;
        if (this.buffer > 0 && this.coyote > 0) {
            v = new Vec2(v.x, Math.max(v.y, 0) * 0.3 + JUMP_SPEED);
            this.buffer = 0;
            this.coyote = 0;
            this.rising = 9;
            this.grounded = false;
            View(() => fx.jump(at.x, at.y - RIDE_HEIGHT));
        } else if (this.buffer > 0 && this.hanging && this.hop === 0) {
            v = new Vec2(v.x, Math.max(v.y, 0) * 0.5 + HOP_SPEED);
            this.buffer = 0;
            this.hop = 45;
            View(() => fx.jump(at.x, at.y));
        }

        if (this.act !== 0 && this.punchWay.lengthSq() > 0 && this.grounded) v = v.add(this.punchWay.scale(1.6));
        body.velocity = Thing.limit(v, 30);

        // Upright, leaning into the run
        const lean = Thing.wrap(-this.run * 0.14 - body.angle);
        const steady = this.hanging && !this.grounded ? 5 : 14;
        body.angularDamping = 0;
        body.spin = Math.min(16, Math.max(-16, lean * steady));
    }

    choose() {
        const left = this.left;
        const right = this.right;
        if (left === null || right === null) return;
        const useLeft = left.holding && !left.anchored;
        const useRight = right.holding && !right.anchored;
        if (useRight) this.act = 2;
        else if (useLeft) this.act = 1;
        else if (this.punchWait === 0) {
            this.act = left.holding ? 2 : right.holding ? 1 : (this.lastHand === 1 ? 2 : 1);
            if (left.holding && right.holding) this.act = 0;
            if (this.act === 0) return;
            this.lastHand = this.act;
            this.punchWait = PUNCH_COOLDOWN;
        }
        this.punchWay = this.aim.lengthSq() > 0.02 ? this.aim.normalized() : new Vec2(this.facing, 0);
    }

    @on(Struck) hurt(e: Struck, thing: Thing) {
        thing.push = thing.push.add(e.push);
        if (this.out) return;
        // A friend's hit pushes and doesn't hurt
        const friendly = e.side >= 0 && e.side === this.side;
        const damage = friendly ? 0 : e.damage;
        this.health -= damage;
        if (e.stun > this.stun) this.stun = e.stun;
        this.reel = 16;
        const at = e.at;
        const power = e.push.length();
        View(() => fx.hit(at.x, at.y, power));
        if (this.health > 0) return;
        this.health = 0;
        this.out = true;
        const tint = this.tint;
        View(() => fx.knockout(at.x, at.y, tint));
    }

    @on(Physics2D.Touched) touched(e: Physics2D.Touched, thing: Thing) {
        const other = e.other;
        if (!(other instanceof Thing) || !other.deadly || this.out) return;
        this.send(Struck, {
            damage: 1000, push: thing.velocity.scale(-0.7), at: thing.at, stun: 0, side: -1,
        });
    }

    /** A flying crate or fighter hits hard. What it threw itself, or stands on, doesn't. */
    @on(Physics2D.Hit) slammed(e: Physics2D.Hit, thing: Thing) {
        const other = e.other;
        if (!(other instanceof Thing) || other.fixed || e.speed < 9) return;
        if (other.lastFamily === this.family || other.velocity.length() < thing.velocity.length() * 0.6) return;
        const push = Thing.limit(other.velocity.scale(0.35 * Math.min(1.5, other.mass)), 9);
        this.send(Struck, { damage: Math.min(45, e.speed * 1.8), push, at: e.point, stun: 24, side: other.lastSide });
    }

    /** Takes it out of the match, with its hands. */
    remove() {
        if (this.left !== null) {
            this.left.drop();
            this.left.destroy();
        }
        if (this.right !== null) {
            this.right.drop();
            this.right.destroy();
        }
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
        const left = new Vec2(at.x - 0.3, at.y - 0.3);
        const right = new Vec2(at.x + 0.3, at.y - 0.3);
        StickHand.spawn({ hand: { fighter: made.fighter, right: false }, thing: { family }, body: { position: left, group: -family }, owner });
        StickHand.spawn({ hand: { fighter: made.fighter, right: true }, thing: { family }, body: { position: right, group: -family }, owner });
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

export const StickHand = defineEntity({
    hand: Hand,
    thing: Thing,
    body: new Physics2D.Body({ layer: L_HAND, mask: 5, gravityScale: 0, bullet: true }), // The world and props
    palm: new Physics2D.CircleCollider({ radius: HAND_RADIUS, density: 3, friction: 0.6 }),
});
