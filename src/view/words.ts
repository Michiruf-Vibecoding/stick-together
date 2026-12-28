// Everything the page says about the match, in one place.
import type { Fighter } from "../sim/fighter.js";
import { Levels } from "../sim/levels/index.js";
import type { Member } from "../sim/member.js";
import { DRAW, GoalKind, Teaming } from "../sim/round.js";

export const TINTS = ["#f2a33a", "#4aa8ff", "#ff5d73", "#5fd38a", "#b98cff", "#ffd84a", "#39d6d0", "#ff8fd0"];
export const TINT_NAMES = ["Orange", "Blue", "Red", "Green", "Purple", "Yellow", "Teal", "Pink"];
export const TEAMS = ["#ff7a45", "#4a90ff"];
export const TEAM_NAMES = ["Orange team", "Blue team"];

export const tintOf = (tint: number): string => TINTS[tint % TINTS.length]!;

export function goalWords(goal: GoalKind, teaming: Teaming): string {
    const together = teaming === Teaming.Together;
    switch (goal) {
        case GoalKind.Survive: return together ? "Stay alive until time runs out" : "Be the last one standing";
        case GoalKind.Reach: return together ? "Get everybody to the exit" : teaming === Teaming.Teams ? "Get your whole team to the exit first" : "Reach the exit first";
        case GoalKind.Deliver: return together ? "Bring the ball to the drop-off" : "Bring the ball to your drop-off";
        case GoalKind.Hold: return together ? "Hold the marked zone" : "Hold the marked zone alone";
        default: return "Warm up. Grab, climb, throw";
    }
}

export const teamingWords = (teaming: Teaming): string =>
    teaming === Teaming.Together ? "Together" : teaming === Teaming.Teams ? "Teams" : "Everyone for themselves";

export function levelTitle(level: number): string {
    return Levels.info(level).title;
}

/** Who won, from the members' point of view. */
export function winnerWords(winner: number, teaming: Teaming, members: readonly Member[]): { text: string; color: string } {
    if (winner === DRAW) return { text: teaming === Teaming.Together ? "Not this time. Try again!" : "Nobody wins", color: "#e8edf2" };
    if (teaming === Teaming.Together) return { text: "You made it!", color: "#5fd38a" };
    if (teaming === Teaming.Teams) return { text: `${TEAM_NAMES[winner] ?? "Nobody"} wins`, color: TEAMS[winner] ?? "#e8edf2" };
    const member = members.find((m) => m.side === winner);
    return { text: member ? `${member.name} wins` : "Round over", color: tintOf(member?.tint ?? 0) };
}

/** What color a fighter's limbs are. */
export const limbColor = (fighter: Fighter, teaming: Teaming): string =>
    teaming === Teaming.Teams ? TEAMS[fighter.side] ?? tintOf(fighter.tint) : tintOf(fighter.tint);
