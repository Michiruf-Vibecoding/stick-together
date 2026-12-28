// Everything that has a body has a Thing: what others may know of it and do to it. Forces from anywhere are added up in
// `push` and given to the physics once a tick.
import { after, on, Events, Physics2D, simulate, Simulated, Stages, Vec2, type i32 } from "@purrnet/cheetah";

export class Thing extends Simulated {
    /** Its place, velocity, spin and angle after the last physics step, for everybody who only has a reference to it. */
    at = Vec2.zero;
    velocity = Vec2.zero;
    spin = 0;
    angle = 0;
    /** The impulse it gets in the next physics step. */
    push = Vec2.zero;
    mass = 1;

    /** Hands can hold it. */
    grippy = true;
    /** Touching it knocks a fighter out. */
    deadly = false;
    /** There's little to push off from: ice. */
    slick = false;
    /** It throws what lands on it back up. */
    bouncy = false;
    /** It never moves, or only as the level says. */
    fixed = false;
    /** A piece of rope: whoever holds it hangs from it. */
    rope = false;
    /** Which fighter it is part of: 0 for none. */
    family: i32 = 0;
    /** Fighters stand on it, and come through from below. */
    ledge = false;
    /** How many fighters carry it. */
    holders: i32 = 0;
    /** The group it collides as, while it's carried, for some ticks after, and else. It doesn't bump into who carried it. */
    with: i32 = 0;
    settle: i32 = 0;
    home: i32 = 0;
    ghost: i32 = 0;
    /** The family and side of who held or struck it last: 0 and -1 for nobody. */
    lastFamily: i32 = 0;
    lastSide: i32 = -1;

    @on(Events.EarlySpawned) placed(body: Physics2D.Body) {
        this.at = body.position;
        this.angle = body.angle;
    }

    @simulate @after(Stages.Tick) shove(body: Physics2D.Body) {
        if (!this.fixed) {
            if (this.with !== 0) this.ghost = this.with;
            else if (this.settle > 0) this.settle -= 1;
            else this.ghost = this.home;
            if (body.group !== this.ghost) body.group = this.ghost;
        }
        if (this.push.x === 0 && this.push.y === 0) return;
        body.impulse = this.push;
        this.push = Vec2.zero;
    }

    @simulate @after(Stages.Physics) look(body: Physics2D.Body) {
        this.at = body.position;
        this.velocity = body.velocity;
        this.spin = body.spin;
        this.angle = body.angle;
    }

    /** `v` turned by `angle`. */
    static turn(v: Vec2, angle: number): Vec2 {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return new Vec2(v.x * c - v.y * s, v.x * s + v.y * c);
    }

    /** `angle` as the same angle between -PI and PI. */
    static wrap(angle: number): number {
        return angle - Math.round(angle / 6.2831853) * 6.2831853;
    }

    /** `v`, no longer than `most`. */
    static limit(v: Vec2, most: number): Vec2 {
        const long = v.length();
        return long > most ? v.scale(most / long) : v;
    }
}
