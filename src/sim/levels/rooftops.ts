// Test level. Survive, everyone for themselves: small on purpose. Two roofs with a gap between, open at the sides.
import { Simulated } from "@purrnet/cheetah";
import { Kit } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Rooftops extends Simulated {
    static info(): LevelInfo {
        return { title: "Rooftops", goal: GoalKind.Survive, teaming: Teaming.Solo, seconds: 60, respawn: -1, need: 0, floor: -9 };
    }

    static build() {
        Kit.ground(-5.2, -3, 7, 6);
        Kit.ground(5.2, -3, 7, 6);
        Kit.ledge(0, 2.7, 4);
        Kit.ledge(-6, 3.4, 2.6);
        Kit.ledge(6, 3.4, 2.6);
        Kit.danger(0, -5.6, 3.4, 0.8);
        Kit.crate(-3.4, 0.6, 0.8);
        Kit.crate(3.4, 0.6, 0.8);
        Kit.rope(0, 8, 8);
        Kit.drops(7, 2.5);
        Kit.start(-7, 1.2, -1);
        Kit.start(7, 1.2, -1);
        Kit.start(-5, 1.2, -1);
        Kit.start(5, 1.2, -1);
        Kit.start(-6, 4.6, -1);
        Kit.start(6, 4.6, -1);
        Kit.start(-1.2, 3.9, -1);
        Kit.start(1.2, 3.9, -1);
    }
}
