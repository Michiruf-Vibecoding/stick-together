// The page: starts the match, feeds it this computer's input, and draws what it says.
import "./style.css";
import * as THREE from "three";
import { Vec2 } from "@purrnet/cheetah";
import { Simulation } from "@purrnet/three";
// Written by `npm run dev` and `npm run build`. Run one of them before `tsc` on a fresh checkout.
import { game } from "./game/game.js";
import { Director } from "./sim/director.js";
import { StickHand, Stickman, type Fighter } from "./sim/fighter.js";
import { Member } from "./sim/member.js";
import { Round, Teaming } from "./sim/round.js";
import { SHOULDER_Y } from "./sim/tuning.js";
import { Devices } from "./view/devices.js";
import { EffectsView } from "./view/effects.js";
import { Hud } from "./view/hud.js";
import { Menu } from "./view/menu.js";
import { Models } from "./view/models.js";
import { Sound } from "./view/sound.js";
import { Stage, themeOf } from "./view/stage.js";
import { StickmanView } from "./view/stickman.js";
import { limbColor, TEAMS, tintOf } from "./view/words.js";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ui = document.querySelector<HTMLDivElement>("#ui")!;
const stage = new Stage(canvas);

// ?join=CODE joins a room as the page loads. ?relay=ws://... meets on a relay of your own (npm run relay), for a local
// network or a test. A released page needs the public key of a free project from purrnet.dev for its rooms.
const params = new URLSearchParams(location.search);
const relay = params.get("relay");
/** ?blind doesn't draw, so that tests run at full speed on a machine without a graphics card. */
const blind = params.has("blind");
const sim = await Simulation.load(game, {
    scene: stage.scene, canvas, camera: stage.camera, start: true,
    desyncCheck: params.has("desync"),
    projectKey: import.meta.env.VITE_PURRNET_PROJECT,
    ...(relay ? { relay, hosting: "player-hosted" as const } : {}),
});

const sound = new Sound();
const effects = new EffectsView(stage);
const devices = new Devices(canvas);
const hud = new Hud(ui, stage, sound);
const menu = new Menu(ui, sim, devices, sound);

const director = (): Director | undefined => sim.entities(Director)[0];
devices.onJoin = (seat) => director()?.addSeat(seat);
devices.onLeave = (seat) => director()?.removeSeat(seat);

/** The color of a side: its team's, or its player's. */
const colorOf = (side: number): string =>
    Round.teaming === Teaming.Teams ? TEAMS[side] ?? "#ffffff" : tintOf(sim.entities(Member).find((m) => m.side === side)?.tint ?? 0);
const models = new Models(sim, colorOf);
sim.models(Stickman, () => new THREE.Object3D());
sim.models(StickHand, () => new THREE.Object3D());

const stickmen = new Map<Fighter, StickmanView>();

/** The torso of the fighter in one of this computer's seats, as last drawn. */
const shoulderOf = (seat: number): Vec2 | null => {
    for (const man of sim.entities(Stickman)) {
        if (man.fighter.dummy || !man.isOwner || man.fighter.seat !== seat) continue;
        const at = sim.modelOf(man)?.position;
        if (at) return new Vec2(at.x, at.y + SHOULDER_Y);
    }
    return null;
};

let level = -1;
let askedAt = 0;
/** Asks for a place for every seat in use that has none: after joining a room, or once a full match has room again. */
function claimSeats(now: number): void {
    if (now - askedAt < 2000 || sim.status.state !== "connected") return;
    askedAt = now;
    const mine = sim.entities(Member).filter((m) => !m.dummy && m.isOwner);
    for (const [seat, device] of devices.seats.entries()) {
        if (device && !mine.some((m) => m.seat === seat)) director()?.addSeat(seat);
    }
}

const clock = new THREE.Timer();
stage.renderer.setAnimationLoop((now) => {
    clock.update(now);
    const seconds = Math.min(0.1, clock.getDelta());
    sim.setInput(devices.read(shoulderOf, (x, y) => stage.toWorld(x, y)));
    sim.frame();
    claimSeats(now);

    if (level !== Round.level) {
        level = Round.level;
        stage.setTheme(themeOf(level));
    }

    // Read on the page, a reference to an entity of several parts gives only one of them, so everything here is matched by
    // number: a fighter and its hands by their family, a member and its fighter by their color
    const hands = new Map<number, (THREE.Object3D | undefined)[]>();
    for (const hand of sim.entities(StickHand)) {
        const pair = hands.get(hand.thing.family) ?? [undefined, undefined];
        pair[hand.hand.right ? 1 : 0] = sim.modelOf(hand);
        hands.set(hand.thing.family, pair);
    }
    const seen: THREE.Vector3[] = [];
    const places = new Map<number, THREE.Vector3>();
    const standing = new Set<number>();
    const alive = new Set<Fighter>();
    for (const man of sim.entities(Stickman)) {
        const torso = sim.modelOf(man);
        if (!torso) continue;
        const { fighter } = man;
        alive.add(fighter);
        let view = stickmen.get(fighter);
        if (!view) {
            stickmen.set(fighter, view = new StickmanView(fighter));
            stage.scene.add(view.root);
        }
        view.update(torso, man.thing.velocity, hands.get(fighter.family) ?? [], limbColor(fighter, Round.teaming), tintOf(fighter.tint), seconds);
        places.set(fighter.tint, torso.position.clone().setY(torso.position.y + 1.25));
        if (fighter.out) continue;
        standing.add(fighter.tint);
        if (torso.position.y > Round.floor) seen.push(torso.position);
    }
    for (const [fighter, view] of stickmen) {
        if (alive.has(fighter)) continue;
        view.dispose();
        stickmen.delete(fighter);
    }

    models.update(now / 1000);
    effects.update(seconds);
    stage.follow(seen, seconds);
    if (!blind) stage.draw();

    const members = sim.entities(Member);
    hud.update(members, places, standing);
    menu.update(members);
});

// For the tests, and for looking around in the browser's console
if (import.meta.env.DEV) {
    const sims = await import("./testing.js");
    sims.expose(sim, devices);
}
