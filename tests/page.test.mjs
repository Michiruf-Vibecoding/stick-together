// The page itself: the menu's buttons, and real devices taking seats.
import { check, hold, open, state, until, wait } from "./lib.mjs";

/** Back from the test's controls to the real devices. */
async function real(start) {
    const page = await open(await start(), "?desync&blind", { width: 1280, height: 720 });
    await until(page, "it stands", (s) => s.fighters[0].grounded);
    return page;
}

export async function theMenuRunsAMatch(start) {
    const page = await real(start);
    await page.getByRole("button", { name: "Play here" }).click();
    await page.getByRole("button", { name: "+ Bot" }).click();
    await until(page, "a dummy comes", (s) => s.members.length === 2);
    await page.getByRole("button", { name: "Remove bot" }).click();
    await until(page, "the dummy goes", (s) => s.members.length === 1);
    await page.getByRole("button", { name: "+ Bot" }).click();
    await until(page, "a dummy comes", (s) => s.members.length === 2);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByLabel("Your name").fill("Ada");
    await page.keyboard.press("Enter");
    await until(page, "the name is taken", (s) => s.members[0].name === "Ada");
    await page.getByLabel("What to play").selectOption({ label: "Everything" });
    await until(page, "the choice is taken", (s) => s.director.playlist === 0);
    await page.getByRole("button", { name: "Close" }).click();
    const team = (await state(page)).members[0].team;
    await page.getByRole("button", { name: /team$/ }).click();
    await until(page, "it switches teams", (s, t) => s.members.find((m) => m.mine).team !== t, team);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByLabel("What to play").selectOption({ label: "All together" });
    await page.getByLabel("Points to win").selectOption("3");
    await until(page, "the choice is taken", (s) => s.director.playlist === -2 && s.director.target === 3);
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Start" }).click();
    await until(page, "a level for everybody together begins", (s) => s.round.phase === 1 && s.round.teaming === 2);
    await until(page, "it's played after the countdown", (s) => s.round.phase === 2);
    check(await page.getByRole("button", { name: "Start" }).isHidden(), "the menu is out of the way");
    await page.keyboard.press("Escape");
    const { number } = (await state(page)).round;
    await page.getByRole("button", { name: "Skip level" }).click();
    await until(page, "the next level comes", (s, n) => s.round.number === n + 1, number);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Back to lobby" }).click();
    await until(page, "it's the lobby again", (s) => s.round.phase === 0 && s.round.level === 0);
    await page.getByRole("button", { name: "Start" }).waitFor();
}

export async function arrowKeysAndAGamepadJoinIn(start) {
    const page = await real(start);
    await page.getByRole("button", { name: "Play here" }).click();
    await page.keyboard.press("KeyD");
    await page.keyboard.press("Enter");
    await until(page, "the arrow keys have a fighter", (s) => s.members.some((m) => m.seat === 1) && s.fighters.length === 2);
    await page.evaluate(() => {
        const button = () => ({ pressed: false, value: 0 });
        window.pad = { index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, button) };
        navigator.getGamepads = () => [window.pad];
    });
    await wait(page, 100);
    await page.evaluate(() => { window.pad.buttons[0].value = 1; });
    await until(page, "the gamepad has a fighter", (s) => s.members.some((m) => m.seat === 2) && s.fighters.length === 3);
    await page.evaluate(() => { window.pad.buttons[0].value = 0; });
    await wait(page, 500);
    const at = async (seat) => { const s = await state(page); return s.fighters.find((f) => f.tint === s.members.find((m) => m.seat === seat).tint).x; };
    const before = [await at(0), await at(1), await at(2)];
    await page.keyboard.down("ArrowRight");
    await page.evaluate(() => { window.pad.axes[0] = -1; });
    await wait(page, 350);
    await page.keyboard.up("ArrowRight");
    await page.evaluate(() => { window.pad.axes[0] = 0; });
    await wait(page, 100);
    check(await at(1) > before[1] + 0.8, "the arrow keys run right");
    check(await at(2) < before[2] - 0.8, "the gamepad runs left");
    await page.getByRole("button", { name: "Remove Player 3" }).click();
    await until(page, "the gamepad's player is out", (s) => !s.members.some((m) => m.seat === 2) && s.fighters.length === 2);
}
