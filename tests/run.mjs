// npm test: plays the game in headless browsers and checks what the match did. One argument picks tests by name:
// `npm test -- goals`. Every page runs with ?desync, which plays each tick twice and logs an error if they differ.
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { launch, serve } from "./lib.mjs";

const only = process.argv[2] ?? "";
const files = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".test.mjs")).sort();
const tests = [];
for (const file of files) {
    for (const [name, test] of Object.entries(await import(`./${file}`))) {
        const label = `${file.replace(".test.mjs", "")}: ${name.replace(/([A-Z])/g, " $1").toLowerCase()}`;
        if (label.includes(only)) tests.push({ label, test, release: file.startsWith("release") });
    }
}
const failed = [];
let passed = 0;

async function run({ label, test }) {
    const browsers = [];
    const start = performance.now();
    try {
        await test(async () => { const browser = await launch(); browsers.push(browser); return browser; });
        const errors = browsers.flatMap((b) => b.contexts().flatMap((c) => c.pages().flatMap((p) => p.errors ?? [])));
        if (errors.length) throw new Error(`The page logged errors:\n${errors.slice(0, 5).join("\n")}`);
        passed++;
        console.log(`ok    ${label} (${((performance.now() - start) / 1000).toFixed(1)} s)`);
    } catch (error) {
        failed.push(label);
        console.log(`FAIL  ${label}\n${error.message.split("\n").slice(0, 200).join("\n")}\n`);
    } finally {
        for (const browser of browsers) await browser.close();
    }
}

// Some at a time, a browser each, with cores to spare: a page that lags behind plays the match too slowly to judge
const waiting = tests.filter((t) => !t.release);
if (waiting.length) {
    const server = await serve();
    const lane = async () => { while (waiting.length) await run(waiting.shift()); };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(6, Math.floor(availableParallelism() / 3))) }, lane));
    await server.close();
}
// The release is built into the same src/game as the dev server's, so it comes after
for (const test of tests.filter((t) => t.release)) await run(test);

console.log(`${passed} passed, ${failed.length} failed`);
process.exit(failed.length || !passed ? 1 : 0);
