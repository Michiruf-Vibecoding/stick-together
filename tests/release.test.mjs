// The page as it is released: built, in a folder of a site that sends no special headers, as GitHub Pages does.
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { check, OUT } from "./lib.mjs";
import { execFileSync } from "node:child_process";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm" };

export async function runsFromAFolderWithoutHeaders(start) {
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--outDir", join(OUT, "release"), "--emptyOutDir", "--logLevel", "error"], {
        stdio: ["ignore", "ignore", "pipe"], 
        // Without the project, or each test run would register its build there
        env: { ...process.env, NODE_ENV: "production", VITE_PURRNET_PROJECT: "" },
    });
    const server = createServer((request, response) => {
        const path = new URL(request.url, "http://x").pathname.replace(/^\/stick-together\//, "") || "index.html";
        const file = join(OUT, "release", path);
        if (!request.url.startsWith("/stick-together/") || !existsSync(file)) return response.writeHead(404).end();
        response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
    }).listen(0, "127.0.0.1");
    try {
        const browser = await start();
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        page.errors = [];
        page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
        page.on("pageerror", (e) => page.errors.push(String(e)));
        await page.goto(`http://127.0.0.1:${server.address().port}/stick-together/`);
        await page.getByRole("button", { name: "Play here" }).click({ timeout: 60000 });
        await page.locator(".card b").getByText("Player 1", { exact: true }).waitFor({ timeout: 60000 });
        check(await page.evaluate(() => !crossOriginIsolated && !("director" in window)), "it isn't isolated, and has no test hooks");
        await page.getByRole("button", { name: "+ Bot" }).click();
        await page.locator(".card b").getByText("Bot 2", { exact: true }).waitFor();
        await page.getByRole("button", { name: "Start" }).click();
        await page.locator(".big strong").filter({ hasText: /\w/ }).waitFor();
        await page.waitForTimeout(3500);
        await page.screenshot({ path: `${OUT}release.png` });
        page.errors = page.errors.filter((e) => !/favicon/.test(e));
    } finally {
        server.close();
    }
}
