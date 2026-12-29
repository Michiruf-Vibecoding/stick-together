// The controls, written in the lobby at the place where you'd use them.
import * as THREE from "three";
import { make } from "./hud.js";
import type { Stage } from "./stage.js";

const HINTS: [x: number, y: number, key: string, what: string][] = [
    [-7, 1.75, "A D  Space", "run and jump, off walls too"],
    [2.2, 5.2, "Left mouse", "punch, or use your weapon"],
    [-1.5, 8.6, "Hold right mouse", "climb ropes, walls and ledges"],
    [9.5, 5.2, "E", "block: bullets fly back"],
    [6.1, 2.1, "Right mouse", "grab whoever is down, then throw them off"],
];

export class Hints {
    private readonly labels = HINTS.map(([x, y, key, what]) => {
        const root = make("div", "hint");
        root.append(make("b", "", key), make("span", "", what));
        return { root, at: new THREE.Vector3(x, y, 0) };
    });

    constructor(root: HTMLElement, private readonly stage: Stage) {
        root.append(...this.labels.map((l) => l.root));
    }

    update(shown: boolean): void {
        for (const { root, at } of this.labels) {
            root.hidden = !shown;
            if (!shown) continue;
            const p = this.stage.toPage(at);
            root.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
    }
}
