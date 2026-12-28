// What the tests read and press (tests/). Only on the dev server's pages.
import { Session, Vec2 } from "@purrnet/cheetah";
import type { Simulation } from "@purrnet/three";
import { Controls } from "./sim/controls.js";
import { Director } from "./sim/director.js";
import { Fighter, Item, StickHand, Stickman } from "./sim/fighter.js";
import { Goal } from "./sim/goals.js";
import { Block, Prop, RopeLink, Zone } from "./sim/kit.js";
import { Member } from "./sim/member.js";
import { Round } from "./sim/round.js";
import type { Devices } from "./view/devices.js";

/** What a test holds down in one seat. */
type Held = { x?: number; y?: number; aim?: [number, number]; jump?: boolean; hit?: boolean; left?: boolean; right?: boolean };

export function expose(sim: Simulation, devices: Devices): void {
    let held: Record<number, Held> | null = null;
    const input = new Controls() as unknown as Record<string, unknown>;
    const read = devices.read.bind(devices);
    devices.read = (...args) => {
        const real = read(...args);
        if (!held) return real;
        for (let seat = 0; seat < 4; seat++) {
            const h = held[seat] ?? {};
            input[`move${seat}`] = new Vec2(h.x ?? 0, h.y ?? 0);
            input[`aim${seat}`] = new Vec2(...(h.aim ?? [0, 0]));
            input[`jump${seat}`] = h.jump ?? false;
            input[`hit${seat}`] = h.hit ?? false;
            input[`left${seat}`] = h.left ?? false;
            input[`right${seat}`] = h.right ?? false;
        }
        return input as unknown as Controls;
    };
    const xy = (v: { x: number; y: number } | undefined) => ({ x: v?.x ?? 0, y: v?.y ?? 0 });
    Object.assign(window, {
        sim, Session,
        hold: (seats: Record<number, Held> | null) => { held = seats; },
        director: () => sim.entities(Director)[0],
        state: () => ({
            status: { ...sim.status },
            round: {
                phase: Round.phase, timer: Round.timer, number: Round.number, level: Round.level, goal: Round.goal, teaming: Round.teaming,
                winner: Round.winner, sides: Round.sides, need: Round.need,
            },
            director: { leader: Director.leader, playlist: Director.playlist, target: Director.target },
            members: sim.entities(Member).map((m) => ({
                name: m.name, seat: m.seat, tint: m.tint, side: m.side, team: m.team, score: m.score, progress: m.progress, dummy: m.dummy,
                mine: !m.dummy && m.isOwner, owner: m.owner, saved: m.savedOrder,
                standing: sim.entities(Fighter).some((f) => f.tint === m.tint && !f.out), has: sim.entities(Fighter).some((f) => f.tint === m.tint),
            })),
            fighters: sim.entities(Stickman).map(({ fighter: f, thing }) => {
                // Matched by family: a reference read on the page may give another part of the entity
                const hand = (right: boolean) => sim.entities(StickHand).find((h) => h.thing.family === f.family && h.hand.right === right)?.hand;
                const left = hand(false), right = hand(true);
                const victim = [left?.victim, right?.victim].find((v) => v != null);
                return {
                    tint: f.tint, side: f.side, ...xy(thing.at), vx: thing.velocity.x, vy: thing.velocity.y, angle: thing.angle,
                    health: f.health, out: f.out, limp: f.limp, grounded: f.grounded, hanging: f.hanging, holders: thing.holders,
                    left: left?.holding ?? false, right: right?.holding ?? false, victim: victim ? sim.get(victim, Fighter, "tint") ?? -1 : -1,
                };
            }),
            items: sim.entities(Item).map((i) => ({ kind: i.constructor.name, ...xy(i.place), held: i.hand !== null })),
            props: sim.entities(Prop).map((p) => ({ cargo: p.cargo, ...xy(p.thing?.at), side: p.thing?.lastSide ?? -1 })),
            counts: {
                blocks: sim.entities(Block).length, links: sim.entities(RopeLink).length, zones: sim.entities(Zone).length,
                goals: sim.entities(Goal).length,
            },
        }),
    });
}
