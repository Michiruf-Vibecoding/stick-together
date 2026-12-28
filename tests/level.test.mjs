// What the parts of a level do.
import { check, command, doom, hold, me, open, play, state, teleport, until, wait } from "./lib.mjs";

async function alone(start, level) {
    const page = await open(await start());
    await hold(page, {});
    if (level) await play(page, level);
    return page;
}

export async function iceIsSlippery(start) {
    const page = await alone(start, 4);
    /** Runs, lets go, and says how far it slides on. */
    const slide = async (x, y, time) => {
        await teleport(page, 0, x, y);
        await until(page, "it stands", (s) => s.fighters[0].grounded);
        await hold(page, { x: 1 });
        await wait(page, time);
        await hold(page, {});
        const from = await me(page);
        await wait(page, 500);
        return { speed: from.vx, far: (await me(page)).x - from.x };
    };
    const ground = await slide(-6.4, 1.2, 100), ice = await slide(-2, 3.2, 600);
    check(ground.speed > ice.speed && ground.far < 1, `it stops on the ground: ${JSON.stringify(ground)}`);
    check(ice.far > 0.3 && ice.far / ice.speed > 3 * ground.far / ground.speed, `it slides on ice: ${JSON.stringify(ice)}`);
}

export async function rubberBounces(start) {
    const page = await alone(start, 3);
    await teleport(page, 0, 0, 1.6);
    await until(page, "it falls on the rubber", (s) => s.fighters[0].y < -1);
    await until(page, "it bounces", (s) => s.fighters[0].vy > 4);
}

export async function ledgesLetThroughFromBelow(start) {
    const page = await alone(start, 1);
    await teleport(page, 0, 6, 1.2);
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    await hold(page, { jump: true });
    await until(page, "it jumps up through it", (s) => s.fighters[0].y > 3.6);
    await hold(page, {});
    await teleport(page, 0, 6, 4.8);
    await until(page, "it stands on the ledge", (s) => s.fighters[0].grounded && s.fighters[0].y > 4.3);
    await hold(page, { y: -1 });
    await until(page, "down drops through it", (s) => s.fighters[0].y < 2.5);
}

export async function hazardsKnockOut(start) {
    const page = await alone(start, 2);
    await doom(page, 0, 7, -4.2);
    await until(page, "it's back", (s) => s.fighters.some((f) => !f.out && f.health === 100));
    check((await state(page)).round.phase === 2, "the round goes on");
}
