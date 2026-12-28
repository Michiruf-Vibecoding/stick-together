// Test level. Survive, everyone for themselves: two roofs, a gap to throw people into, and items to fight over.
import { Simulated } from "@purrnet/cheetah";
import { ItemKind } from "../items.js";
import { Kit } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Rooftops extends Simulated {
    static info(): LevelInfo {
        return { title: "Rooftops", goal: GoalKind.Survive, teaming: Teaming.Solo, seconds: 90, respawn: -1, need: 0, floor: -9 };
    }

    static build() {
        Kit.ground(-7, -3, 8, 6);
        Kit.ground(7, -3, 8, 6);
        Kit.ledge(0, 2.4, 4.5);
        Kit.ledge(-8, 3, 3.5);
        Kit.ledge(8, 3, 3.5);
        Kit.danger(0, -5.6, 6, 0.8);
        Kit.crate(-4.2, 0.6, 0.9);
        Kit.crate(4.2, 0.6, 0.9);
        Kit.items(0, 3, ItemKind.Any, 7);
        Kit.items(-8, 3.6, ItemKind.Bat, 14);
        Kit.items(8, 3.6, ItemKind.Bat, 14);
        Kit.start(-9, 1.2, -1);
        Kit.start(9, 1.2, -1);
        Kit.start(-6, 1.2, -1);
        Kit.start(6, 1.2, -1);
        Kit.start(-8, 4.2, -1);
        Kit.start(8, 4.2, -1);
        Kit.start(-1.2, 3.6, -1);
        Kit.start(1.2, 3.6, -1);
    }
}
