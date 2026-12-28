// Test level. Deliver, two teams: one ball, and a drop-off for each side at the other end.
import { Simulated } from "@purrnet/cheetah";
import { Kit, ZoneKind } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Tug extends Simulated {
    static info(): LevelInfo {
        return { title: "Tug of Ball", goal: GoalKind.Deliver, teaming: Teaming.Teams, seconds: 150, respawn: 2.5, need: 0.7, floor: -9 };
    }

    static build() {
        Kit.ground(-8, -1, 11, 2);
        Kit.ground(8, -1, 11, 2);
        Kit.rubber(0, -3, 5, 0.6);
        Kit.ledge(0, 2.6, 3.6);
        Kit.ledge(-6, 3, 3);
        Kit.ledge(6, 3, 3);
        Kit.ground(-13, 1, 1, 6);
        Kit.ground(13, 1, 1, 6);
        Kit.zone(ZoneKind.DropOff, 11.2, 1.2, 2.4, 2.4, 0);
        Kit.zone(ZoneKind.DropOff, -11.2, 1.2, 2.4, 2.4, 1);
        Kit.cargo(0, 3.6);
        Kit.start(-7, 1.2, 0);
        Kit.start(-9, 1.2, 0);
        Kit.start(-5, 1.2, 0);
        Kit.start(-6, 4.2, 0);
        Kit.start(7, 1.2, 1);
        Kit.start(9, 1.2, 1);
        Kit.start(5, 1.2, 1);
        Kit.start(6, 4.2, 1);
    }
}
