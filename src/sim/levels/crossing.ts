// Test level. Reach, together: climb, swing over the gaps, and bring everybody to the exit.
import { Simulated } from "@purrnet/cheetah";
import { Kit, ZoneKind } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Crossing extends Simulated {
    static info(): LevelInfo {
        return { title: "The Crossing", goal: GoalKind.Reach, teaming: Teaming.Together, seconds: 240, respawn: 2, need: 0, floor: -9 };
    }

    static build() {
        Kit.ground(-14, -1, 8, 2);
        Kit.rope(-6.8, 6.5, 12);
        Kit.ground(-1, -1, 6, 2);
        Kit.checkpoint(-2.5, 1.5, 1);
        Kit.ground(1.5, 2.6, 1, 5.2);
        Kit.lift(4.6, 4, 2.4, 0.4, 5, 0, 7, 0);
        Kit.danger(7, -5, 9, 0.8);
        Kit.ground(14.5, 2, 5, 2);
        Kit.checkpoint(13.5, 4.5, 2);
        Kit.lift(19.5, 4, 4, 0.4, 0, 0, 4, 0.9);
        Kit.ground(25, 3, 5, 2);
        Kit.zone(ZoneKind.Exit, 25.8, 5.4, 2.6, 2.8, -1);
        Kit.crate(-12, 0.6, 0.9);
        Kit.start(-16.5, 1.2, -1);
        Kit.start(-15.5, 1.2, -1);
        Kit.start(-14.5, 1.2, -1);
        Kit.start(-13.5, 1.2, -1);
    }
}
