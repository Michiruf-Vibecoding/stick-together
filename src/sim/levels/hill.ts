// Test level. Hold, everyone for themselves: a slippery hill that nobody keeps for long.
import { Simulated } from "@purrnet/cheetah";
import { ItemKind } from "../items.js";
import { Kit, Stuff, ZoneKind } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Hill extends Simulated {
    static info(): LevelInfo {
        return { title: "Cold Hill", goal: GoalKind.Hold, teaming: Teaming.Solo, seconds: 120, respawn: 2, need: 12, floor: -9 };
    }

    static build() {
        Kit.ground(0, -1, 20, 2);
        Kit.ice(0, 1, 5, 2);
        Kit.block(-3.6, 0.65, 3, 0.5, Stuff.Ice, 0.62);
        Kit.block(3.6, 0.65, 3, 0.5, Stuff.Ice, -0.62);
        Kit.zone(ZoneKind.Hill, 0, 3.6, 5, 3.2, -1);
        Kit.lift(-8, 1.5, 2.4, 0.4, 0, 4, 5, 0);
        Kit.lift(8, 1.5, 2.4, 0.4, 0, 4, 5, 0);
        Kit.rope(0, 9.5, 9);
        Kit.items(-8.5, 0.6, ItemKind.Any, 9);
        Kit.items(8.5, 0.6, ItemKind.Any, 9);
        Kit.start(-9, 1.2, -1);
        Kit.start(9, 1.2, -1);
        Kit.start(-7, 1.2, -1);
        Kit.start(7, 1.2, -1);
        Kit.start(-6, 1.2, -1);
        Kit.start(6, 1.2, -1);
    }
}
