// The lobby. Nothing is at stake, and there's one of everything to try.
import { Simulated } from "@purrnet/cheetah";
import { ItemKind } from "../items.js";
import { Kit } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Playground extends Simulated {
    static info(): LevelInfo {
        return { title: "Playground", goal: GoalKind.None, teaming: Teaming.Solo, seconds: 0, respawn: 1.2, need: 0, floor: -10 };
    }

    static build() {
        Kit.ground(0, -1, 26, 2);
        Kit.ground(-13.5, 2, 1, 8);
        Kit.ground(13.5, 2, 1, 8);
        Kit.ledge(-7, 2.6, 4);
        Kit.ledge(-9.5, 5, 3);
        Kit.rubber(9.5, 0.2, 2.4, 0.4);
        Kit.lift(4, 3, 2.6, 0.4, 4, 0, 6, 0);
        Kit.rope(-1.5, 8, 11);
        Kit.crate(6, 0.6, 0.9);
        Kit.crate(6.2, 1.6, 0.7);
        Kit.items(-9.5, 5.6, ItemKind.Any, 6);
        Kit.items(2, 0.6, ItemKind.Shotgun, 6);
        Kit.items(7.8, 0.6, ItemKind.Any, 6);
        Kit.start(-4, 1.2, -1);
        Kit.start(4, 1.2, -1);
        Kit.start(-2, 1.2, -1);
        Kit.start(2, 1.2, -1);
        Kit.start(-6, 1.2, -1);
        Kit.start(0, 1.2, -1);
        Kit.start(-8, 1.2, -1);
        Kit.start(11.5, 1.2, -1);
    }
}
