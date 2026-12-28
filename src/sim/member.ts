// Somebody who takes part: a player, one of several at the same computer, or a dummy. A member stays for the whole match;
// its fighter comes and goes.
import { command, on, Events, Simulated, Vec2, withOwnership, type i32 } from "@purrnet/cheetah";
import { Fighter } from "./fighter.js";

export class Member extends Simulated {
    /** Which of its computer's seats it sits in. */
    seat: i32 = 0;
    name: string = "";
    /** Its color, by number. */
    tint: i32 = 0;
    /** Its team where the level has teams: 0 or 1. */
    team: i32 = 0;
    /** Its side in this round. */
    side: i32 = 0;
    dummy = false;

    /** Points in this match. */
    score: i32 = 0;
    /** What its side has reached of the goal in this round. */
    progress: i32 = 0;

    fighter: Fighter | null = null;
    /** Ticks since its fighter fell. */
    away: i32 = 0;
    /** The last checkpoint of its side. */
    saved = Vec2.zero;
    savedOrder: i32 = 0;

    standing(): boolean {
        return this.fighter !== null && !this.fighter.out;
    }

    @command @withOwnership rename(name: string) {
        const wanted = name.trim();
        if (wanted.length > 0 && wanted.length <= 14) this.name = wanted;
    }

    @command @withOwnership switchTeam() {
        this.team = 1 - this.team;
    }

    @on(Events.Destroyed) gone() {
        if (this.fighter !== null) this.fighter.remove();
    }

    /** How many of a side stand. */
    static standingOn(side: i32): i32 {
        let count: i32 = 0;
        for (const member of Member.findAll()) {
            if (member.side === side && member.standing()) count += 1;
        }
        return count;
    }
}
