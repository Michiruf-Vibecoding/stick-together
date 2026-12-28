// Two computers in one match, over a relay on this machine: no internet needed.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { check, command, doom, hold, open, state, teleport, until, wait } from "./lib.mjs";

async function withRelay(test) {
    const relay = spawn(process.execPath, ["node_modules/@purrnet/vite/bin/purr-relay.mjs"], {
        env: { ...process.env, PURR_HIDDEN: "1", PORT: "0" }, stdio: ["ignore", "pipe", "inherit"],
    });
    const lines = createInterface({ input: relay.stdout });
    try {
        const [address] = await once(lines, "line", { signal: AbortSignal.timeout(10000) });
        await test(`&relay=${encodeURIComponent(address)}`);
    } finally {
        lines.close();
        relay.kill();
    }
}

/** A host and a guest in one room. A browser each: a tab in the background would stand still. */
async function meet(start, relay, guestLine = "") {
    const host = await open(await start(), `?desync&blind${relay}`);
    await hold(host, {});
    const opened = await host.evaluate(async () => { const r = await window.Session.open(); return { ok: r.ok, message: r.message }; });
    check(opened.ok, `the room opens: ${opened.message}`);
    await until(host, "the room has a code", (s) => s.status.room !== "");
    const { room } = (await state(host)).status;
    const guest = await open(await start(), `?desync&blind&join=${encodeURIComponent(room)}${relay}${guestLine}`);
    await hold(guest, {});
    for (const page of [host, guest]) {
        await until(page, "both are there", (s) => s.members.length === 2 && s.fighters.length === 2 && s.members.some((m) => m.mine), null, 30000);
    }
    check(!(await state(guest)).status.server, "the guest is a guest");
    return { host, guest, room };
}

const mine = (s) => s.members.find((m) => m.mine).tint;

/** Everything lies still: both pages must show the same. */
async function same(host, guest) {
    await hold(host, {});
    await hold(guest, {});
    let last = "";
    for (let i = 0; i < 25; i++) {
        await wait(host, 200);
        const [a, b] = await Promise.all([state(host), state(guest)]);
        const far = [];
        for (const f of a.fighters) {
            const other = b.fighters.find((g) => g.tint === f.tint);
            if (!other || Math.hypot(other.x - f.x, other.y - f.y) > 0.05 || other.health !== f.health) far.push(f.tint);
        }
        const scores = (s) => JSON.stringify([s.round.phase, s.round.level, s.members.map((m) => [m.name, m.score, m.side, m.tint])]);
        if (!far.length && a.fighters.length === b.fighters.length && scores(a) === scores(b)) return;
        last = JSON.stringify([a.fighters, b.fighters, scores(a), scores(b)]);
    }
    throw new Error(`The two pages don't show the same match:\n${last}`);
}

export async function twoComputersPlayTheSameMatch(start) {
    await withRelay(async (relay) => {
        const { host, guest } = await meet(start, relay, "&latency=40&jitter=8&loss=1");
        const hostTint = mine(await state(host)), guestTint = mine(await state(guest));
        check(hostTint !== guestTint, "each has its own color");

        // Each moves its own fighter, and the other sees it
        await teleport(host, hostTint, -4, 1.2);
        await teleport(host, guestTint, 0, 1.2);
        await until(guest, "the guest is placed", (s, t) => Math.abs(s.fighters.find((f) => f.tint === t)?.x) < 0.3, guestTint);
        await hold(guest, { x: 1 });
        await until(host, "the host sees the guest run", (s, t) => s.fighters.find((f) => f.tint === t).x > 1.5, guestTint);
        await hold(guest, {});

        // The guest punches the host
        await teleport(host, hostTint, -4, 1.2);
        await teleport(host, guestTint, -5, 1.2);
        await wait(guest, 700);
        await hold(guest, { aim: [1, 0] });
        await wait(guest, 200);
        await hold(guest, { aim: [1, 0], hit: true });
        for (const page of [host, guest]) {
            await until(page, "both see the hit", (s, t) => s.fighters.find((f) => f.tint === t).health < 100, hostTint);
        }
        await same(host, guest);

        // The host starts a match; a guest can't
        await command(guest, "begin");
        await wait(guest, 500);
        check((await state(host)).round.phase === 0, "only the leader starts a match");
        await command(host, "choose", 1, 1);
        await command(host, "begin");
        for (const page of [host, guest]) await until(page, "the round counts down", (s) => s.round.phase === 1 && s.round.level === 1);
        await command(host, "hurry", 1);
        await until(host, "it's played", (s) => s.round.phase === 2);
        await doom(host, hostTint, 0, -4.4);
        for (const page of [host, guest]) {
            await until(page, "both see the guest win", (s, t) => s.round.phase >= 3 && s.members.find((m) => m.tint === t).score === 1, guestTint);
        }
        await same(host, guest);
    });
}

export async function leavingAndJoiningLate(start) {
    await withRelay(async (relay) => {
        const { host, guest, room } = await meet(start, relay);
        // Two players at the guest's computer
        await command(guest, "addSeat", 1);
        await until(host, "three take part", (s) => s.members.length === 3 && s.fighters.length === 3);
        await guest.evaluate(() => window.Session.leave());
        await until(host, "both of the guest's are gone", (s) => s.members.length === 1 && s.fighters.length === 1);

        // Joins in the middle of a round against each other: watches, and plays in the next
        await command(host, "addDummy");
        await until(host, "the dummy is there", (s) => s.members.length === 2);
        await command(host, "level", 1);
        await command(host, "hurry", 1);
        await until(host, "the round is played", (s) => s.round.phase === 2 && s.round.level === 1);
        const late = await open(await start(), `?desync&blind&join=${encodeURIComponent(room)}${relay}`);
        await hold(late, {});
        await until(late, "it sees the round, without a fighter", (s) => s.round.level === 1 && s.members.some((m) => m.mine && !m.has), null, 30000);
        await wait(late, 500);
        check((await state(late)).fighters.length === 2, "it has no fighter in this round");
        await command(host, "level", 2);
        await until(late, "it plays the next one", (s) => s.round.level === 2 && s.members.some((m) => m.mine && m.has));
    });
}
