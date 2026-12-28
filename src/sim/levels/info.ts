import { GoalKind, Teaming } from "../round.js";
import type { i32 } from "@purrnet/cheetah";

/** What the game has to know of a level before it's built. */
export type LevelInfo = {
    title: string;
    goal: GoalKind;
    teaming: Teaming;
    /** The time limit in seconds, 0 for none. */
    seconds: i32;
    /** Seconds until a fallen fighter is back, -1 for never. */
    respawn: number;
    /** Seconds the goal takes, for Hold and Deliver. */
    need: number;
    /** Fighters below this height are out. */
    floor: number;
};
