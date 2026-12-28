// What a round is about. Each goal is a class of its own: judge() looks at the match each tick and calls Round.decide(side)
// once somebody has won, and ahead() names the side that wins when time runs out. A new one: a class here, its GoalKind in
// round.ts, a line in Goals.begin, and its words in src/view/words.ts.
import { simulate, Simulated, type i32 } from "@purrnet/cheetah";
import { Prop, Zone, ZoneKind } from "./kit.js";
import { Member } from "./member.js";
import { DRAW, GoalKind, NO_SIDE, Phase, Round, Teaming } from "./round.js";

export abstract class Goal extends Simulated {
    abstract judge(): void;
    abstract ahead(): i32;

    @simulate run() {
        if (Round.phase !== Phase.Playing || Round.winner !== NO_SIDE) return;
        this.judge();
        if (Round.winner !== NO_SIDE) return;
        if (Round.timer === 0) {
            Round.decide(this.ahead());
            return;
        }
        // Nobody is left, and nobody comes back
        if (Round.respawn >= 0) return;
        for (const member of Member.findAll()) {
            if (member.standing()) return;
        }
        Round.decide(DRAW);
    }
}

/** The last side with somebody standing. Together: everybody who lasts until time runs out. */
export class SurviveGoal extends Goal {
    judge() {
        if (Round.sides < 2) return;
        let side: i32 = NO_SIDE;
        for (const member of Member.findAll()) {
            if (!member.standing()) continue;
            if (side !== NO_SIDE && side !== member.side) return; // Two sides still stand
            side = member.side;
        }
        if (side !== NO_SIDE) Round.decide(side);
    }

    /** The healthiest side. */
    ahead(): i32 {
        let best: i32 = DRAW;
        let most = 0;
        for (const member of Member.findAll()) {
            let health = 0;
            for (const other of Member.findAll()) {
                if (other.side === member.side && other.fighter !== null) health += other.fighter.health;
            }
            if (health > most) {
                most = health;
                best = member.side;
            } else if (health === most && best !== member.side) {
                best = DRAW;
            }
        }
        return best;
    }
}

/** The first side with everybody in the exit. */
export class ReachGoal extends Goal {
    judge() {
        for (const member of Member.findAll()) {
            member.progress = member.fighter !== null && member.standing() && ReachGoal.inExit(member) ? 1 : 0;
        }
        for (const member of Member.findAll()) {
            if (member.progress === 0) continue;
            let missing = false;
            for (const other of Member.findAll()) {
                if (other.side !== member.side || other.progress === 1) continue;
                if (other.standing() || Round.respawn >= 0) missing = true;
            }
            if (!missing) {
                Round.decide(member.side);
                return;
            }
        }
    }

    static inExit(member: Member): boolean {
        if (member.fighter === null || member.fighter.thing === null) return false;
        const at = member.fighter.thing.at;
        for (const zone of Zone.findAll()) {
            if (zone.kind === ZoneKind.Exit && (zone.side === NO_SIDE || zone.side === member.side) && zone.holds(at)) return true;
        }
        return false;
    }

    /** Against each other, the most in the exit. Together it's everybody or nobody. */
    ahead(): i32 {
        if (Round.teaming === Teaming.Together) return DRAW;
        let best: i32 = DRAW;
        let most: i32 = 0;
        for (const member of Member.findAll()) {
            let count: i32 = 0;
            for (const other of Member.findAll()) {
                if (other.side === member.side) count += other.progress;
            }
            if (count > most) {
                most = count;
                best = member.side;
            } else if (count === most && best !== member.side) {
                best = DRAW;
            }
        }
        return best;
    }
}

/** The first side to bring the cargo to its drop-off, and keep it there for a moment. */
export class DeliverGoal extends Goal {
    resting: i32 = 0;

    judge() {
        let there: i32 = NO_SIDE;
        for (const zone of Zone.findAll()) {
            if (zone.kind !== ZoneKind.DropOff) continue;
            const side = DeliverGoal.carrier(zone);
            if (side !== NO_SIDE) there = zone.side === NO_SIDE ? side : zone.side;
            zone.taken = side;
        }
        this.resting = there === NO_SIDE ? 0 : this.resting + 1;
        if (this.resting >= Round.need) Round.decide(there);
    }

    /** Whose cargo lies in the zone: the side that touched it last. */
    static carrier(zone: Zone): i32 {
        for (const prop of Prop.findAll()) {
            if (prop.cargo && prop.thing !== null && zone.holds(prop.thing.at)) return prop.thing.lastSide;
        }
        return NO_SIDE;
    }

    ahead(): i32 { return DRAW; }
}

/** The first side to be alone in the zone for long enough, in all. */
export class HoldGoal extends Goal {
    judge() {
        for (const zone of Zone.findAll()) {
            if (zone.kind !== ZoneKind.Hill) continue;
            let side: i32 = NO_SIDE;
            let fought = false;
            for (const member of Member.findAll()) {
                if (!member.standing() || member.fighter === null || member.fighter.thing === null) continue;
                if (!zone.holds(member.fighter.thing.at)) continue;
                if (side !== NO_SIDE && side !== member.side) fought = true;
                side = member.side;
            }
            zone.taken = fought ? NO_SIDE : side;
            if (fought || side === NO_SIDE) continue;
            for (const member of Member.findAll()) {
                if (member.side !== side) continue;
                member.progress += 1;
                if (member.progress >= Round.need) Round.decide(side);
            }
        }
    }

    ahead(): i32 {
        if (Round.teaming === Teaming.Together) return DRAW;
        let best: i32 = DRAW;
        let most: i32 = 0;
        for (const member of Member.findAll()) {
            if (member.progress > most) {
                most = member.progress;
                best = member.side;
            } else if (member.progress === most && best !== member.side) {
                best = DRAW;
            }
        }
        return best;
    }
}

export class Goals extends Simulated {
    /** Starts judging. The director clears it with the level. */
    static begin(kind: GoalKind) {
        if (kind === GoalKind.Survive) SurviveGoal.spawn({});
        else if (kind === GoalKind.Reach) ReachGoal.spawn({});
        else if (kind === GoalKind.Deliver) DeliverGoal.spawn({});
        else if (kind === GoalKind.Hold) HoldGoal.spawn({});
    }

    static clear() {
        for (const goal of Goal.findAll()) goal.destroy();
    }
}
