// The arenas for last one standing. Each fits on one screen, is open at its sides and has one idea of its own.
import { Simulated, type i32 } from "@purrnet/cheetah";
import { Kit } from "../kit.js";
import { GoalKind, Teaming } from "../round.js";
import type { LevelInfo } from "./info.js";

export class Arenas extends Simulated {
    static info(which: i32): LevelInfo {
        let title = "Elevators";
        if (which === 1) title = "Trampolines";
        else if (which === 2) title = "Windmill";
        else if (which === 3) title = "Falling Floor";
        else if (which === 4) title = "Ice and a Saw";
        else if (which === 5) title = "Crate Pile";
        return { title, goal: GoalKind.Survive, teaming: Teaming.Solo, seconds: 60, respawn: -1, need: 0, floor: -7 };
    }

    static build(which: i32) {
        if (which === 1) Arenas.trampolines();
        else if (which === 2) Arenas.windmill();
        else if (which === 3) Arenas.fallingFloor();
        else if (which === 4) Arenas.ice();
        else if (which === 5) Arenas.crates();
        else Arenas.elevators();
        Kit.drops(which === 2 ? 4 : 7, 2.5);
    }

    static elevators() {
        Kit.ground(-8.5, -1.5, 4, 3);
        Kit.ground(8.5, -1.5, 4, 3);
        Kit.lift(-3, -1, 3, 0.4, 0, 5, 5, 0);
        Kit.lift(3, 4, 3, 0.4, 0, -5, 5, 0);
        Kit.ledge(0, 5.4, 2.6);
        Kit.starts(9.8, 1.2, 0.8);
    }

    static trampolines() {
        Kit.rubber(-6, -1, 4.4, 0.6);
        Kit.rubber(6, -1, 4.4, 0.6);
        Kit.ground(0, -1, 4, 2);
        Kit.ledge(-6.5, 4.4, 2.6);
        Kit.ledge(6.5, 4.4, 2.6);
        Kit.starts(7.4, 1, 0.9);
    }

    static windmill() {
        Kit.ground(-8.5, -1, 4, 2);
        Kit.ground(8.5, -1, 4, 2);
        Kit.ground(0, -2.4, 6, 1.6);
        Kit.lift(0, 3, 8, 0.4, 0, 0, 10, 0.8);
        Kit.starts(9.8, 1.2, 0.8);
    }

    /** From the outside in, until only the ledge is left. */
    static fallingFloor() {
        for (let i: i32 = -4; i <= 4; i++) {
            const out = i < 0 ? -i : i;
            Kit.tile(i * 2.2, -0.4, 2.16, 0.8, 4 + (4 - out) * 4 + Math.random() * 3);
        }
        Kit.ledge(0, 3, 3);
        Kit.starts(8.6, 1.2, 1.8);
    }

    static ice() {
        Kit.ice(0, -0.6, 16, 1.2);
        Kit.saw(-6, 3.7, 1.5, 12, 0, 6);
        Kit.starts(7.2, 1.2, 1.5);
    }

    static crates() {
        Kit.ground(0, -1, 10, 2);
        Kit.ledge(-8, 2, 2.6);
        Kit.ledge(8, 2, 2.6);
        for (let i: i32 = 0; i < 4; i++) Kit.crate(-1.65 + i * 1.1, 0.55, 1);
        for (let i: i32 = 0; i < 3; i++) Kit.crate(-1.1 + i * 1.1, 1.6, 1);
        for (let i: i32 = 0; i < 2; i++) Kit.crate(-0.55 + i * 1.1, 2.65, 1);
        Kit.starts(9, 3.4, 0.6);
    }
}
