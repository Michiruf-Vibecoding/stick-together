// Goals, teams, points and the course of a match.
import { check, command, doom, hold, open, play, state, teleport, until, wait } from "./lib.mjs";

async function withDummies(start, count) {
    const page = await open(await start());
    await hold(page, {});
    for (let i = 0; i < count; i++) await command(page, "addDummy");
    await until(page, "the dummies are there", (s, n) => s.fighters.length === n + 1, count);
    return page;
}
const decided = (page, side) => until(page, `side ${side} wins`, (s, w) => s.round.phase === 3 && s.round.winner === w, side);
const sideOf = async (page, tint) => (await state(page)).members.find((m) => m.tint === tint).side;

export async function surviveIsWonByTheLastOneStanding(start) {
    const page = await withDummies(start, 2);
    await play(page, 1);
    check(new Set((await state(page)).members.map((m) => m.side)).size === 3, "everybody is a side of their own");
    await doom(page, 1, 0, -4.4);
    await until(page, "one is out, and the round goes on", (s) => !s.members.find((m) => m.tint === 1).standing && s.round.phase === 2);
    await doom(page, 2, 0, -4.4);
    await decided(page, await sideOf(page, 0));
    check((await state(page)).members.find((m) => m.tint === 0).score === 1, "the winner has a point");
}

export async function reachNeedsEverybody(start) {
    const page = await withDummies(start, 1);
    await play(page, 2);
    await teleport(page, 0, 25.8, 5.4);
    await until(page, "one is in the exit", (s) => s.members.find((m) => m.tint === 0).progress === 1);
    await wait(page, 400);
    check((await state(page)).round.phase === 2, "one alone isn't enough");
    await teleport(page, 1, 25.4, 5.4);
    await decided(page, 0);
    check((await state(page)).members.every((m) => m.score === 1), "both have a point");
}

export async function aCheckpointBringsEverybodyBackThere(start) {
    const page = await withDummies(start, 1);
    await play(page, 2);
    await teleport(page, 0, -2.5, 1.4);
    await until(page, "it's saved for both", (s) => s.members.every((m) => m.saved === 1));
    await doom(page, 1, 7, -4.2);
    await until(page, "the other one is out", (s) => !s.members.find((m) => m.tint === 1).standing);
    await until(page, "and back at the checkpoint", (s) => s.fighters.some((f) => f.tint === 1 && !f.out && Math.abs(f.x + 2.5) < 2));
}

export async function deliverIsWonByTheOwnersOfTheDropOff(start) {
    const page = await withDummies(start, 1);
    await play(page, 3);
    const s = await state(page);
    check(new Set(s.members.map((m) => m.side)).size === 2, "there are two teams");
    const mine = s.members.find((m) => m.mine).side;
    const way = mine === 0 ? 1 : -1;
    await teleport(page, 1, -way * 9, 1.2);   // Out of the way
    await teleport(page, 0, way * 5, 1.2);
    await command(page, "ball", way * 5.9, 0.6);
    await until(page, "the ball is there", (s, x) => s.props.length === 1 && Math.abs(s.props[0].x - x) < 0.5, way * 5.9);
    await hold(page, { aim: [way, -0.3], grab: true });
    await until(page, "it carries the ball", (s, side) => s.fighters.some((f) => f.tint === 0 && f.carries === 2) && s.props[0].side === side, mine);
    await hold(page, { aim: [way * 0.8, 0.6], x: way });
    await until(page, "it's at the drop-off, and its team wins", (s, side) => s.round.phase === 3 && s.round.winner === side, mine);
}

export async function holdCountsTimeAloneInTheZone(start) {
    const page = await withDummies(start, 1);
    await play(page, 4);
    const progress = async (tint) => (await state(page)).members.find((m) => m.tint === tint).progress;
    await teleport(page, 0, 0.4, 3.1);
    await until(page, "time counts", (s) => s.members.find((m) => m.tint === 0).progress > 30);
    await teleport(page, 1, -0.6, 3.1);
    await wait(page, 300);
    const before = await progress(0);
    await wait(page, 500);
    check(await progress(0) === before && await progress(1) === 0, "nobody's time counts while both are there");
    await command(page, "hurry", 1);
    await decided(page, await sideOf(page, 0));
}

export async function togetherOutOfTimeTriesAgain(start) {
    const page = await withDummies(start, 1);
    await play(page, 2);
    await command(page, "hurry", 1);
    await until(page, "nobody wins", (s) => s.round.phase === 3 && s.round.winner === -2);
    const { number } = (await state(page)).round;
    await command(page, "hurry", 1);
    await until(page, "the same level comes again", (s, n) => s.round.level === 2 && s.round.number === n + 1 && s.round.phase === 1, number);
}

export async function aMatchRunsFromStartToFinishAndBack(start) {
    const page = await withDummies(start, 1);
    await command(page, "choose", 1, 2);
    await until(page, "the choice is taken", (s) => s.director.target === 2 && s.director.playlist === 1);
    await command(page, "begin");
    for (let round = 1; round <= 2; round++) {
        await until(page, `round ${round} counts down`, (s, n) => s.round.phase === 1 && s.round.number === n && s.fighters.length === 2, round);
        const at = (await state(page)).fighters[0].x;
        await hold(page, { x: 1, jump: true });
        await wait(page, 300);
        check(Math.abs((await state(page)).fighters[0].x - at) < 0.3, "nobody moves before the start");
        await hold(page, {});
        await command(page, "hurry", 1);
        await until(page, "it's played", (s) => s.round.phase === 2);
        await doom(page, 1, 0, -4.4);
        await until(page, "it's decided", (s, n) => s.round.phase === 3 && s.members.find((m) => m.tint === 0).score === n, round);
        await command(page, "hurry", 1);
    }
    await until(page, "the match is won", (s) => s.round.phase === 4);
    await command(page, "hurry", 1);
    await until(page, "everybody is back in the lobby", (s) => s.round.phase === 0 && s.round.level === 0 && s.fighters.length === 2);
    const { counts } = await state(page);
    check(counts.goals === 0 && counts.zones === 0 && counts.links === 11, `nothing of the old levels is left: ${JSON.stringify(counts)}`);
}

export async function everybodyWhoComesAtOnceGetsAPlaceOfTheirOwn(start) {
    const page = await open(await start());
    await hold(page, {});
    // All in one go, twice for the same seat, and more than there is room for
    await page.evaluate(() => {
        const director = window.director();
        for (const seat of [1, 1, 2, 3]) director.addSeat(seat);
        for (let i = 0; i < 7; i++) director.addDummy();
    });
    await until(page, "the match is full", (s) => s.members.length === 8 && s.fighters.length === 8);
    await wait(page, 300);
    const { members } = await state(page);
    check(members.length === 8, "nobody more came in");
    check(new Set(members.map((m) => m.tint)).size === 8, "each has its own color");
    check(new Set(members.filter((m) => !m.dummy).map((m) => m.seat)).size === 4, "each seat is taken once");
    check(members.filter((m) => m.team === 0).length === 4, "the teams are even");
}

/** Every arena: bots start on solid ground, fight, and the next one is another. */
export async function theArenasFollowEachOther(start) {
    const page = await withDummies(start, 3);
    await command(page, "choose", -3, 20);
    await command(page, "begin");
    let last = 0;
    for (let round = 1; round <= 5; round++) {
        await until(page, `round ${round} counts down`, (s, n) => s.round.phase === 1 && s.round.number === n && s.fighters.length === 4, round);
        const { round: now } = await state(page);
        check(now.level !== last && now.goal === 1, `another arena comes (${now.level} after ${last})`);
        last = now.level;
        await command(page, "hurry", 1);
        await until(page, "a weapon falls from the sky", (s) => s.items.length > 0);
        await command(page, "skip");
    }
}

export async function everybodyStartsOnTheirFeetInEveryArena(start) {
    const page = await withDummies(start, 7);
    for (let level = 5; level <= 10; level++) {
        await play(page, level);
        await until(page, `all eight are in arena ${level}`, (s) => s.fighters.length === 8);
        await wait(page, 900);
        const { fighters } = await state(page);
        check(fighters.length === 8 && fighters.every((f) => !f.out && f.y > -3), `nobody falls at the start of arena ${level}: ${JSON.stringify(fighters.map((f) => [f.x, f.y]))}`);
    }
}
