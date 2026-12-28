// The state of the round everybody is in. It depends on nothing else, so everything can read it.
import { Simulated, type i32 } from "@purrnet/cheetah";

export enum Phase { Lobby, Countdown, Playing, Decided, Finished }
export enum GoalKind { None, Survive, Reach, Deliver, Hold }
export enum Teaming { Solo, Teams, Together }

/** No side: nobody has won yet, or a zone that belongs to everybody. */
export const NO_SIDE = -1;
/** The round ended without a winner. */
export const DRAW = -2;

export class Round extends Simulated {
    static phase: Phase = Phase.Lobby;
    /** Ticks left in this phase. While playing: ticks left on the clock, or -1 for no time limit. */
    static timer: i32 = 0;
    static number: i32 = 0;
    static level: i32 = 0;
    static goal: GoalKind = GoalKind.None;
    static teaming: Teaming = Teaming.Solo;
    /** Ticks until a fallen fighter is back, or -1 for never. */
    static respawn: i32 = 60;
    /** Below this height a fighter is out. */
    static floor = -12;
    /** What the goal needs: ticks in the zone for Hold. */
    static need: i32 = 0;
    /** The side that won, NO_SIDE while playing, DRAW for nobody. */
    static winner: i32 = -1;
    /** How many sides stood at the start. */
    static sides: i32 = 0;
    /** The next number for a fighter's family (what belongs to one body). */
    static families: i32 = 0;

    /** Bots fight. Else they stand still, to practice on. */
    static fierce = true;

    static decide(side: i32) {
        if (Round.phase === Phase.Playing && Round.winner === NO_SIDE) Round.winner = side;
    }
}
