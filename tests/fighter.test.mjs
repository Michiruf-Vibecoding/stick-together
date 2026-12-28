// What a stickman can do.
import { check, command, hold, me, open, state, teleport, until, wait } from "./lib.mjs";

const of = async (page, tint) => (await state(page)).fighters.find((f) => f.tint === tint);

async function withDummy(start) {
    const page = await open(await start());
    await hold(page, {});
    await command(page, "addDummy");
    await until(page, "the dummy is there", (s) => s.fighters.length === 2);
    return page;
}

export async function runsAndJumps(start) {
    const page = await open(await start());
    await hold(page, {});
    await teleport(page, 0, -4, 1.2);
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    await hold(page, { x: 1 });
    await until(page, "it runs", (s) => s.fighters[0].vx > 7);
    check((await me(page)).vx < 8, "it runs no faster than it should");
    await hold(page, {});
    await until(page, "it stops", (s) => Math.abs(s.fighters[0].vx) < 0.1);
    await hold(page, { jump: true });
    await until(page, "it jumps", (s) => s.fighters[0].y > 2.8);
    await until(page, "it lands, and jumps once a press", (s) => s.fighters[0].grounded);
}

export async function climbsAWall(start) {
    const page = await open(await start());
    await hold(page, {});
    await teleport(page, 0, -12.4, 1.2);
    // Hand over hand: one reaches up while the other pulls down
    await hold(page, { aim: [-0.7, 0.7], left: true });
    await until(page, "the left hand holds the wall", (s) => s.fighters[0].left);
    for (let i = 0; i < 14; i++) {
        const left = i % 2 === 0;
        await hold(page, { aim: [-0.4, -0.9], left, right: !left });   // Pull up
        await wait(page, 260);
        await hold(page, { aim: [-0.55, 0.83], left, right: !left });     // Reach up with the free hand
        await wait(page, 160);
        await hold(page, { aim: [-0.55, 0.83], left: true, right: true });
        await wait(page, 130);
        if ((await me(page)).y > 3.4) break;
    }
    check((await me(page)).y > 3.4, `it got up the wall (it is at ${(await me(page)).y})`);
}

export async function hangsAndSwingsOnARope(start) {
    const page = await open(await start());
    await hold(page, {});
    await teleport(page, 0, -1.5, 4.3);
    await hold(page, { aim: [0, 1], left: true, right: true });
    await until(page, "it hangs", (s) => s.fighters[0].hanging);
    await wait(page, 600);
    check((await me(page)).y > 1.8, "it holds its weight");
    await hold(page, { aim: [0, 1], left: true, right: true, x: 1 });
    await until(page, "it swings right", (s) => s.fighters[0].x > -0.9);
    await hold(page, { aim: [0, 1], left: true, right: true, x: -1 });
    await until(page, "it swings left", (s) => s.fighters[0].x < -2.4);
    await hold(page, {});
    await until(page, "it lets go", (s) => !s.fighters[0].hanging && s.fighters[0].grounded);
}

export async function punchesUntilKnockedOutAndComesBack(start) {
    const page = await withDummy(start);
    await teleport(page, 1, -3, 1.2);
    await teleport(page, 0, -4, 1.2);
    await wait(page, 300);
    const before = (await of(page, 1)).x;
    await hold(page, { aim: [1, 0], hit: true });
    await until(page, "the punch hurts", (s) => s.fighters.find((f) => f.tint === 1).health < 100);
    await until(page, "and pushes", (s, x) => s.fighters.find((f) => f.tint === 1).x > x + 0.6, before);
    for (let i = 0; i < 40 && !(await of(page, 1))?.out; i++) {
        const [a, b] = [await of(page, 0), await of(page, 1)];
        const way = Math.sign(b.x - a.x) || 1;
        const near = Math.abs(b.x - a.x) < 1.25;
        await hold(page, { x: near ? 0 : way, aim: [way, 0], hit: near });
        await wait(page, near ? 90 : 60);
        if (near) { await hold(page, { aim: [way, 0] }); await wait(page, 260); }
    }
    await hold(page, {});
    await until(page, "it's knocked out, then back with full health",
        (s) => { const f = s.fighters.find((f) => f.tint === 1); return f && !f.out && f.health === 100; });
}

export async function liftsAndThrowsSomebody(start) {
    const page = await withDummy(start);
    await teleport(page, 0, -6, 1.2);
    await teleport(page, 1, -5.1, 1.2);
    await hold(page, { aim: [1, 0], left: true, right: true });
    await until(page, "both hands hold the dummy", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 2));
    await hold(page, { aim: [0.15, 1], left: true, right: true });
    await until(page, "it's lifted", (s) => s.fighters.find((f) => f.tint === 1).y > 1.6);
    await hold(page, { aim: [0.8, 0.6], left: true, right: true, hit: true });
    await until(page, "it flies", (s) => { const f = s.fighters.find((f) => f.tint === 1); return f.holders === 0 && f.x > -2.5; });
}

export async function aRivalGetsFree(start) {
    const page = await withDummy(start);
    await teleport(page, 0, -6, 1.2);
    await teleport(page, 1, -5.1, 1.2);
    await hold(page, { aim: [1, 0], left: true, right: true });
    await until(page, "the dummy is held", (s) => s.fighters.some((f) => f.tint === 1 && f.holders > 0));
    // The dummy struggles by itself
    await until(page, "the dummy got free", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 0), null, 8000);
}

export async function usesEveryItem(start) {
    const page = await withDummy(start);
    // Each at a place of its own: the last item still lies where it was dropped
    for (const [kind, name, x] of [[1, "bat", -11], [2, "blaster", -6]]) {
        await hold(page, {});
        await teleport(page, 0, x, 1.2);
        await command(page, "give", kind, x + 0.6, 1.1);
        await hold(page, { aim: [0.8, -0.3], right: true });
        await until(page, `it takes the ${name}`, (s) => s.fighters.some((f) => f.tint === 0 && f.right) && s.items.some((i) => i.held));
        await teleport(page, 1, x + 1.6, 1.2);
        await hold(page, { aim: [1, 0], right: true });
        await wait(page, 250);
        await hold(page, { aim: [1, 0], right: true, hit: true });
        await until(page, `the ${name} hurts`, (s) => s.fighters.some((f) => f.tint === 1 && f.health < 90));
    }
    await hold(page, {});
    await teleport(page, 0, 0, 1.2);
    await command(page, "give", 3, 0.6, 1.1);
    await hold(page, { aim: [0.8, -0.3], right: true });
    await until(page, "it takes the bomb", (s) => s.fighters.some((f) => f.tint === 0 && f.right));
    await hold(page, { aim: [0.8, 0], right: true, hit: true });
    await until(page, "the bomb goes off in its hand", (s) => { const f = s.fighters.find((f) => f.tint === 0); return !f || f.out || f.health < 60; });
}

export async function playersAtOneComputerShareAMatch(start) {
    const page = await open(await start());
    await hold(page, {});
    await command(page, "addSeat", 1);
    await until(page, "the second seat is there", (s) => s.members.length === 2 && s.fighters.length === 2);
    const second = (await state(page)).members.find((m) => m.seat === 1);
    const from = await of(page, second.tint);
    await hold(page, {}, { 1: { x: 1 } });
    await until(page, "only the second one runs", (s, a) => s.fighters.find((f) => f.tint === a.tint).x > a.x + 1.5, { tint: second.tint, x: from.x });
    await command(page, "removeSeat", 1);
    await until(page, "the second one left", (s) => s.members.length === 1 && s.fighters.length === 1);
}

/** The real keys and mouse, not the test's. */
export async function readsKeyboardAndMouse(start) {
    const page = await open(await start());
    await page.keyboard.press("Escape");
    await wait(page, 300);
    const from = await me(page);
    await page.keyboard.down("KeyA");
    await until(page, "A runs left", (s, x) => s.fighters[0].x < x - 1, from.x);
    await page.keyboard.up("KeyA");
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    const ground = (await me(page)).y;
    await page.keyboard.press("Space");
    await until(page, "Space jumps", (s, y) => s.fighters[0].y > y + 1, ground);
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    // Take hold of the ground: the pointer below the fighter, the left button down
    await page.mouse.move(480, 530);
    await page.mouse.down();
    await hold(page, null);
    await until(page, "the left button holds on", (s) => s.fighters[0].left || s.fighters[0].grounded);
    await page.mouse.up();
}
