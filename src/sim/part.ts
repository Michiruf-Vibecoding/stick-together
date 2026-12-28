// Marks everything that belongs to the level, so that all of it goes when the next one comes.
import { Simulated } from "@purrnet/cheetah";

export class LevelPart extends Simulated {
    static clear() {
        for (const part of LevelPart.findAll()) part.destroy();
    }
}
