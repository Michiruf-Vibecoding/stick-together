// What every test needs: the dev server, browsers, and ways to read and play the match.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";

export const OUT = new URL("./output/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

let address = "";

export async function serve() {
    // Vite takes the next free port if this one is in use
    const server = await createServer({ server: { host: "127.0.0.1", port: 4180 }, logLevel: "error" });
    await server.listen();
    address = `http://127.0.0.1:${server.httpServer.address().port}/`;
    return server;
}

export const launch = () => chromium.launch({ args: ["--mute-audio", "--enable-unsafe-swiftshader"] });

/** Opens the game. Everything the page logs as an error is in `page.errors`. */
export async function open(browser, query = "?desync&blind", size = { width: 960, height: 540 }) {
    const page = await browser.newPage({ viewport: size });
    page.errors = [];
    page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
    page.on("pageerror", (e) => page.errors.push(String(e.stack ?? e)));
    await page.goto(address + query);
    await page.waitForFunction(() => typeof window.state === "function" && window.state().fighters.length > 0, null, { timeout: 90000 });
    // Bots stand still, unless a test wants them to fight. A guest can't say, and needn't
    await page.evaluate(() => window.director().bots(false));
    return page;
}

export const state = (page) => page.evaluate(() => window.state());
export const me = async (page, seat = 0) => {
    const s = await state(page);
    const member = s.members.find((m) => m.mine && m.seat === seat);
    return s.fighters.find((f) => f.tint === member?.tint);
};
/** Holds these controls down until the next call: { x, y, aim, jump, hit, grab } for seat 0, or by seat. */
export const hold = (page, seat0, others = {}) => page.evaluate((seats) => window.hold(seats), { 0: seat0, ...others });
export const command = (page, name, ...args) => page.evaluate(([n, a]) => window.director()[n](...a), [name, args]);
export const wait = (page, ms) => page.waitForTimeout(ms);

/** Waits until `test`, run in the page with the state and `arg`, is true. */
export async function until(page, what, test, arg = null, timeout = 15000) {
    try {
        await page.waitForFunction(({ source, arg }) => new Function("s", "arg", `return (${source})(s, arg)`)(window.state(), arg),
            { source: test.toString(), arg }, { timeout, polling: 30 });
    } catch (error) {
        const s = await state(page).catch(() => null);
        throw new Error(`Waited ${timeout} ms for: ${what}\n${JSON.stringify(s, null, 1)}\n${error.message.split("\n")[0]}`);
    }
}

export function check(condition, what) {
    if (!condition) throw new Error(`Expected: ${what}`);
}

/** Opens a level and waits until it's being played. */
export async function play(page, level) {
    await command(page, "level", level);
    await until(page, `level ${level} is up`, (s, l) => s.round.level === l && s.fighters.length > 0, level);
    if (level === 0) return;
    await command(page, "hurry", 1);
    await until(page, "the round has begun", (s) => s.round.phase === 2);
}

/** Puts the fighter of this color at a place, new and healthy, and waits until it is there. */
export async function teleport(page, tint, x, y) {
    await command(page, "teleport", tint, x, y);
    await until(page, `fighter ${tint} is near ${x}, ${y}`, (s, a) => s.fighters.some((f) => f.tint === a.tint && Math.hypot(f.x - a.x, f.y - a.y) < 1.5), { tint, x, y });
}

/** Puts a fighter where it's knocked out: it may be gone before the page can see it there. */
export async function doom(page, tint, x, y) {
    await command(page, "teleport", tint, x, y);
    await until(page, `fighter ${tint} is out`, (s, t) => !s.members.find((m) => m.tint === t).standing, tint);
}
