// What a stickman can do.
import { check, command, hold, me, open, play, state, teleport, until, wait } from "./lib.mjs";

const of = async (page, tint) => (await state(page)).fighters.find((f) => f.tint === tint);

async function alone(start) {
    const page = await open(await start());
    await hold(page, {});
    return page;
}

async function withBot(start) {
    const page = await alone(start);
    await command(page, "addDummy");
    await until(page, "the bot is there", (s) => s.fighters.length === 2);
    return page;
}

export async function runsAndJumps(start) {
    const page = await alone(start);
    await teleport(page, 0, -6, 1.2);
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    await hold(page, { x: 1 });
    await until(page, "it runs", (s) => s.fighters[0].vx > 8.3);
    check((await me(page)).vx < 9.5, "it runs no faster than it should");
    await hold(page, {});
    await until(page, "it stops", (s) => Math.abs(s.fighters[0].vx) < 0.1);
    await hold(page, { jump: true });
    await until(page, "it jumps", (s) => s.fighters[0].y > 3);
    await until(page, "it lands, and jumps once a press", (s) => s.fighters[0].grounded);
}

export async function jumpsFromWallToWall(start) {
    const page = await alone(start);
    await teleport(page, 0, -12.4, 1.2);
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    await hold(page, { x: -1, jump: true });
    await until(page, "it's up", (s) => s.fighters[0].y > 2.4);
    await until(page, "it slides down the wall slowly", (s) => s.fighters[0].vy < -2 && s.fighters[0].vy > -3.6 && !s.fighters[0].grounded);
    await hold(page, { x: -1 });
    await wait(page, 40);
    await hold(page, { x: -1, jump: true });
    await until(page, "it jumps off the wall", (s) => s.fighters[0].vx > 3 && s.fighters[0].vy > 5);
}

export async function climbsAWall(start) {
    const page = await alone(start);
    await teleport(page, 0, -12.4, 1.2);
    await hold(page, { x: -1, y: 1, grab: true });
    await until(page, "it climbs over the top and stands there", (s) => s.fighters[0].grounded && s.fighters[0].y > 6.5 && s.fighters[0].x < -12.9);
}

export async function climbsAndSwingsOnARope(start) {
    const page = await alone(start);
    await teleport(page, 0, -1.5, 4.3);
    await hold(page, { aim: [0, 1], grab: true });
    await until(page, "it hangs on the rope", (s) => s.fighters[0].cling === 3);
    await wait(page, 500);
    const { y } = await me(page);
    check(y > 2.5, `it holds its weight (${y})`);
    await hold(page, { x: 1, grab: true });
    await until(page, "it swings right", (s) => s.fighters[0].x > -0.7);
    await hold(page, { x: -1, grab: true });
    await until(page, "it swings left", (s) => s.fighters[0].x < -2.4);
    await hold(page, { y: 1, grab: true });
    await until(page, "it climbs up", (s, y) => s.fighters[0].cling === 3 && s.fighters[0].y > y + 1.2, y);
    await hold(page, {});
    await until(page, "it lets go", (s) => s.fighters[0].cling === 0 && s.fighters[0].grounded);
}

export async function hangsFromALedgeAndClimbsOntoIt(start) {
    const page = await alone(start);
    await teleport(page, 0, -7, 1.35);
    await hold(page, { grab: true });
    await until(page, "it hangs under the ledge", (s) => s.fighters[0].cling === 2);
    await hold(page, { grab: true, x: 1 });
    await until(page, "it goes along it", (s) => s.fighters[0].x > -6.3 && s.fighters[0].cling === 2);
    await hold(page, { grab: true, y: 1 });
    await until(page, "it's on top", (s) => s.fighters[0].y > 3.4 && s.fighters[0].grounded);
}

export async function twoPunchesKnockDownButNeverOut(start) {
    const page = await withBot(start);
    await teleport(page, 1, -5, 1.2);
    await teleport(page, 0, -6.1, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await hold(page, { aim: [1, 0], hit: true });
    await until(page, "a punch costs balance", (s) => s.fighters.some((f) => f.tint === 1 && f.poise > 0 && f.poise < 100));
    await hold(page, {});
    await until(page, "it comes back", (s) => s.fighters.some((f) => f.tint === 1 && f.poise === 100 && f.grounded), null, 8000);
    for (let i = 0; i < 6; i++) await command(page, "floor", 1);
    await until(page, "it lies there", (s) => s.fighters.some((f) => f.tint === 1 && f.limp && f.poise === 0));
    check(!(await of(page, 1)).out, "it isn't out");
    await until(page, "it gets up again", (s) => s.fighters.some((f) => f.tint === 1 && !f.limp && f.poise === 100 && f.grounded));
}

export async function onlyWhoLiesThereIsGrabbedAndThrown(start) {
    const page = await withBot(start);
    await teleport(page, 0, -6, 1.2);
    await teleport(page, 1, -5, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await hold(page, { aim: [1, 0], grab: true });
    await wait(page, 400);
    check((await of(page, 1)).holders === 0, "somebody who stands can't be grabbed");
    await hold(page, { aim: [1, 0] });
    await command(page, "floor", 1);
    await until(page, "it lies there", (s) => s.fighters.some((f) => f.tint === 1 && f.poise === 0));
    await hold(page, { aim: [1, 0], grab: true });
    await until(page, "one press takes the bot", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 1));
    await hold(page, { aim: [0, 1] });
    await until(page, "it's overhead, without holding the button", (s) => s.fighters.find((f) => f.tint === 1).y > 1.9);
    await hold(page, { aim: [0.9, 0.4], grab: true });
    await until(page, "the next press throws it", (s) => { const f = s.fighters.find((f) => f.tint === 1); return f.holders === 0 && f.vx > 12; });
}

export async function dropsTheWeaponToGrabSomebody(start) {
    const page = await withBot(start);
    await teleport(page, 0, -11.5, 1.2);
    await command(page, "give", 2, -11.2, 0.8);
    await until(page, "it has the pistol", (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 1));
    await teleport(page, 1, -10.6, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await command(page, "floor", 1);
    await until(page, "it lies there", (s) => s.fighters.some((f) => f.tint === 1 && f.poise === 0));
    await hold(page, { aim: [1, 0], grab: true });
    await until(page, "it holds the bot, not the pistol", (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 2) && s.items.every((i) => !i.held));
}

export async function aRivalGetsFree(start) {
    const page = await withBot(start);
    await teleport(page, 0, -6, 1.2);
    await teleport(page, 1, -5, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await command(page, "floor", 1);
    await until(page, "it lies there", (s) => s.fighters.some((f) => f.tint === 1 && f.poise === 0));
    await hold(page, { aim: [1, 0], grab: true });
    await until(page, "the bot is held", (s) => s.fighters.some((f) => f.tint === 1 && f.holders > 0));
    await until(page, "it struggles free", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 0), null, 8000);
}

/** Walks up to nothing: a weapon at its feet is in its hand at once, and hurts the bot beside it. */
export async function picksUpAndUsesEveryWeapon(start) {
    const page = await withBot(start);
    for (const [kind, name] of [[1, "bat"], [2, "pistol"], [4, "shotgun"], [5, "rocket launcher"], [6, "minigun"], [7, "crate gun"]]) {
        await hold(page, {});
        // What it threw may have bounced back
        await command(page, "tidy");
        await teleport(page, 0, -11.5, 1.2);
        await until(page, "its hands are empty", (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 0));
        await command(page, "give", kind, -11.2, 0.8);
        await until(page, `it picks up the ${name}`, (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 1));
        const far = kind === 1 ? 1.5 : 4;
        await teleport(page, 1, -11.5 + far, 1.2);
        await until(page, "both stand", (s) => s.fighters.length === 2 && s.fighters.every((f) => f.grounded));
        await hold(page, { aim: [1, 0], hit: true });
        await until(page, `the ${name} hits`, (s) => s.fighters.some((f) => f.tint === 1 && f.poise < 95));
        await hold(page, { aim: [1, 0.8], grab: true });
        await until(page, "it throws it away", (s) => s.fighters.every((f) => f.tint !== 0 || f.carries === 0));
    }
}

export async function bombsAreThrownAndGoOff(start) {
    const page = await withBot(start);
    for (const [kind, name] of [[3, "bomb"], [8, "black hole"]]) {
        await hold(page, {});
        await teleport(page, 0, -11.5, 1.2);
        await command(page, "give", kind, -11.2, 0.8);
        await until(page, `it picks up the ${name}`, (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 1));
        await teleport(page, 1, -4, 1.2);
        await until(page, "both stand", (s) => s.fighters.length === 2 && s.fighters.every((f) => f.grounded));
        await hold(page, { aim: [1, 0.1], hit: true });
        await until(page, `the ${name} flies`, (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 0));
        await hold(page, {});
        await until(page, `the ${name} hits`, (s) => s.fighters.some((f) => f.poise < 95));
    }
}

export async function gunsKickHardEnoughToFly(start) {
    const page = await alone(start);
    await teleport(page, 0, -11.5, 1.2);
    await command(page, "give", 4, -11.2, 0.8);
    await until(page, "it has the shotgun", (s) => s.fighters[0].carries === 1);
    await hold(page, { aim: [0, -1] });
    await wait(page, 150);
    await hold(page, { aim: [0, -1], hit: true });
    await until(page, "a shot at the floor throws it up", (s) => s.fighters[0].vy > 6);
    await until(page, "eight shots empty it, and then it's thrown away", (s) => s.fighters[0].carries === 0);
}

export async function blocksBulletsAndPunches(start) {
    const page = await alone(start);
    await command(page, "addSeat", 1);
    await until(page, "the second one is there", (s) => s.fighters.length === 2);
    await teleport(page, 0, -11.5, 1.2);
    await teleport(page, 1, -8.5, 1.2);
    await command(page, "give", 2, -11.2, 0.8);
    await until(page, "it has the pistol", (s) => s.fighters.some((f) => f.tint === 0 && f.carries === 1) && s.fighters.every((f) => f.grounded));
    await hold(page, { aim: [1, 0] }, { 1: { aim: [-1, 0], block: true } });
    await until(page, "it blocks", (s) => s.fighters.some((f) => f.tint === 1 && f.guarding));
    await hold(page, { aim: [1, 0], hit: true }, { 1: { aim: [-1, 0], block: true } });
    await until(page, "the bullet comes back", (s) => s.fighters.some((f) => f.tint === 0 && f.poise < 100));
    check((await of(page, 1)).poise === 100, "the one who blocks isn't hurt");
    await until(page, "nobody can block for ever", (s) => s.fighters.some((f) => f.tint === 1 && !f.guarding));
    await hold(page, {});
    // A blocked punch throws the puncher off
    await teleport(page, 0, 3, 1.2);
    await teleport(page, 1, 4.1, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await hold(page, { aim: [1, 0] }, { 1: { block: true } });
    await until(page, "it blocks again", (s) => s.fighters.some((f) => f.tint === 1 && f.guarding));
    await hold(page, { aim: [1, 0], hit: true }, { 1: { block: true } });
    await until(page, "the puncher tumbles", (s) => s.fighters.some((f) => f.tint === 0 && f.limp));
    check((await of(page, 1)).poise === 100, "the punch doesn't hurt");
}

/** Two bots that fight, in the arena: they hurt each other and the round ends. */
export async function botsFight(start) {
    const page = await withBot(start);
    await command(page, "addDummy");
    await until(page, "three are there", (s) => s.members.length === 3);
    await command(page, "bots", true);
    await play(page, 1);
    await until(page, "somebody is hit", (s) => s.fighters.some((f) => f.poise < 100), null, 20000);
    await until(page, "somebody is out", (s) => s.members.some((m) => !m.standing), null, 45000);
}

export async function playersAtOneComputerShareAMatch(start) {
    const page = await alone(start);
    await command(page, "addSeat", 1);
    await until(page, "the second seat is there", (s) => s.members.length === 2 && s.fighters.length === 2);
    const second = (await state(page)).members.find((m) => m.seat === 1);
    const from = await of(page, second.tint);
    await hold(page, {}, { 1: { x: 1 } });
    await until(page, "only the second one runs", (s, a) => s.fighters.find((f) => f.tint === a.tint).x > a.x + 1.2, { tint: second.tint, x: from.x });
    await command(page, "removeSeat", 1);
    await until(page, "the second one left", (s) => s.members.length === 1 && s.fighters.length === 1);
}

/** The real keys and mouse, not the test's. */
export async function readsKeyboardAndMouse(start) {
    const page = await open(await start());
    await command(page, "addDummy");
    await until(page, "the bot is there", (s) => s.fighters.length === 2 && s.fighters.every((f) => f.grounded));
    await page.keyboard.press("Escape");
    const from = await me(page);
    await page.keyboard.down("KeyA");
    await until(page, "A runs left", (s, x) => s.fighters.find((f) => f.tint === 0).x < x - 1, from.x);
    await page.keyboard.up("KeyA");
    await page.keyboard.down("KeyW");
    await until(page, "W jumps", (s) => s.fighters.find((f) => f.tint === 0).y > 2.4);
    await page.keyboard.up("KeyW");
    await teleport(page, 1, 4, 1.2);
    await teleport(page, 0, 3, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await page.mouse.move(940, 330);
    await page.mouse.down();
    await until(page, "the left button punches", (s) => s.fighters.some((f) => f.tint === 1 && f.poise < 100));
    await page.mouse.up();
    await teleport(page, 1, 4, 1.2);
    await teleport(page, 0, 3, 1.2);
    await until(page, "both stand", (s) => s.fighters.every((f) => f.grounded));
    await page.keyboard.down("KeyE");
    await until(page, "E blocks", (s) => s.fighters.some((f) => f.tint === 0 && f.guarding));
    await page.keyboard.up("KeyE");
    await command(page, "floor", 1);
    await until(page, "it lies there", (s) => s.fighters.some((f) => f.tint === 1 && f.poise === 0));
    await page.mouse.down({ button: "right" });
    await until(page, "the right button grabs", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 1));
    await page.mouse.up({ button: "right" });
    await wait(page, 100);
    await page.mouse.down({ button: "right" });
    await until(page, "and throws", (s) => s.fighters.some((f) => f.tint === 1 && f.holders === 0 && f.flung > 0));
    await page.mouse.up({ button: "right" });
    // The right button counts while the left one is held, and holds on to a wall
    await page.mouse.down();
    await teleport(page, 0, -12.4, 1.2);
    await page.mouse.down({ button: "right" });
    await page.keyboard.down("KeyA");
    await until(page, "it climbs", (s) => s.fighters.some((f) => f.tint === 0 && f.cling === 1));
    await page.mouse.up({ button: "right" });
    await until(page, "it lets go", (s) => s.fighters.some((f) => f.tint === 0 && f.cling === 0));
    await page.mouse.up();
    await page.keyboard.up("KeyA");
}
