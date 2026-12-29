// The list of levels. To add one: write its class like the others here, then give it a number in COUNT, info and build.
import { Simulated, type i32 } from "@purrnet/cheetah";
import { Arenas } from "./arenas.js";
import { Crossing } from "./crossing.js";
import { Hill } from "./hill.js";
import type { LevelInfo } from "./info.js";
import { Playground } from "./playground.js";
import { Rooftops } from "./rooftops.js";
import { Tug } from "./tug.js";

/** How many there are. Number 0 is the lobby, and the arenas are the last ones. */
const FIRST_ARENA = 5;
export const LEVEL_COUNT = 11;

export class Levels extends Simulated {
    static info(level: i32): LevelInfo {
        if (level === 1) return Rooftops.info();
        if (level === 2) return Crossing.info();
        if (level === 3) return Tug.info();
        if (level === 4) return Hill.info();
        if (level >= FIRST_ARENA) return Arenas.info(level - FIRST_ARENA);
        return Playground.info();
    }

    static build(level: i32) {
        if (level === 1) Rooftops.build();
        else if (level === 2) Crossing.build();
        else if (level === 3) Tug.build();
        else if (level === 4) Hill.build();
        else if (level >= FIRST_ARENA) Arenas.build(level - FIRST_ARENA);
        else Playground.build();
    }
}
