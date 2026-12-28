// npm test: plays the game in headless browsers and checks what the match did. One argument picks tests by name:
// `npm test -- goals`. Every page runs with ?desync, which plays each tick twice and logs an error if they differ.
import { readdirSync } from "node:fs";
import { launch, serve } from "./lib.mjs";

const only = process.argv[2] ?? "";
const files = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".test.mjs"))
    // The release is built into the same src/game as the dev server's, so it comes last, with the server closed
    .sort((a, b) => Number(a.startsWith("release")) - Number(b.startsWith("release")) || a.localeCompare(b));
const server = await serve();
let passed = 0;
const failed = [];
for (const file of files) {
    const tests = Object.entries(await import(`./${file}`)).filter(([name]) => `${file} ${name}`.includes(only));
    if (tests.length && file.startsWith("release")) await server.close();
    for (const [name, test] of tests) {
        const browsers = [];
        const start = performance.now();
        const label = `${file.replace(".test.mjs", "")}: ${name.replace(/([A-Z])/g, " $1").toLowerCase()}`;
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
}
await server.close().catch(() => {});
console.log(`${passed} passed, ${failed.length} failed`);
process.exit(failed.length || !passed ? 1 : 0);
