// The start screen, the lobby's dock with everybody in it, and the sheet with everything else (the gear, or Escape).
import { Session } from "@purrnet/cheetah";
import type { Simulation } from "@purrnet/three";
import { Director, PLAY_ALL, PLAY_ARENAS, PLAY_TOGETHER, PLAY_VERSUS } from "../sim/director.js";
import { LEVEL_COUNT } from "../sim/levels/index.js";
import type { Member } from "../sim/member.js";
import { Phase, Round } from "../sim/round.js";
import { MAX_MEMBERS } from "../sim/tuning.js";
import { DEVICE_NAMES, type Devices } from "./devices.js";
import { make } from "./hud.js";
import type { Sound } from "./sound.js";
import { levelTitle, tintOf } from "./words.js";

const say = (element: HTMLElement, text: string): void => { if (element.textContent !== text) element.textContent = text; };
const button = (text: string, press: () => void, className = ""): HTMLButtonElement => {
    const made = make("button", className, text);
    made.onclick = () => { made.blur(); press(); };
    return made;
};

export class Menu {
    // The start screen
    private readonly title = make("div", "title");
    private readonly host = button("Play with friends", () => void this.openRoom(), "main");
    private readonly here = button("Play here", () => this.enter(), "main second");
    private readonly code = make("input");
    private readonly note = make("p", "note");

    // The lobby
    private readonly dock = make("div", "dock");
    private readonly cards = make("div", "cards");
    private readonly begin = button("Start", () => this.director?.begin(), "main");
    private readonly waiting = make("p", "waiting");
    private readonly roomRow = make("div", "room");
    private readonly room = make("strong");
    private readonly copied = button("Copy invite link", () => void this.copy());
    private cardsShown = "";

    // The sheet
    private readonly gear = button("Menu", () => this.toggle(), "gear");
    private readonly shade = make("div", "shade");
    private readonly name = make("input");
    private readonly playlist = make("select");
    private readonly target = make("select");
    private readonly bots = button("", () => this.director?.bots(!Round.fierce));
    private readonly settings = make("div", "fields");
    private readonly during = make("div", "row");
    private readonly leave = button("Leave room", () => Session.leave());

    private started = false;
    private open = false;
    private busy = false;
    private chosenAt = -1000;
    private members: readonly Member[] = [];
    private named: Member | undefined;

    constructor(root: HTMLElement, private readonly sim: Simulation, private readonly devices: Devices, private readonly sound: Sound, joining: boolean) {
        this.build();
        root.append(this.dock, this.roomRow, this.gear, this.shade, this.title);
        if (joining) this.enter();
        devices.onMenu = () => { if (this.started) this.toggle(); else this.enter(); };
        Session.onDisconnected(({ message }) => {
            // Back to the start screen, and nobody stays without a match: go on alone
            this.started = false;
            this.open = false;
            this.tell(message || "You left the room.", Boolean(message));
            if (sim.status.state === "offline") Session.start();
        });
    }

    /** The start screen or the sheet is over the picture. */
    get covers(): boolean { return !this.started || this.open; }

    private toggle(): void {
        this.open = !this.open;
        (document.activeElement as HTMLElement | null)?.blur();
    }

    /** From the start screen into the lobby. */
    private enter(): void {
        this.started = true;
        this.tell("");
        (document.activeElement as HTMLElement | null)?.blur();
    }

    private get director(): Director | undefined {
        return this.sim.entities(Director)[0];
    }

    private tell(text: string, bad = false): void {
        this.note.textContent = text;
        this.note.classList.toggle("bad", bad);
    }

    private build(): void {
        this.code.placeholder = "Room code";
        this.code.maxLength = 24;
        this.code.setAttribute("aria-label", "Room code");
        this.code.onkeydown = (e) => { if (e.key === "Enter") void this.join(); };
        const join = make("div", "row");
        join.append(this.code, button("Join", () => void this.join()));
        const box = make("div", "box");
        box.append(make("h1", "", "Stick Together"), this.host, this.here, join, this.note);
        this.title.append(box);

        this.dock.append(this.cards, this.begin, this.waiting);
        this.roomRow.append(make("span", "", "Room"), this.room, this.copied);

        this.name.maxLength = 14;
        this.name.value = localStorage.getItem("name") ?? "";
        this.name.placeholder = "Player";
        this.name.onchange = () => { localStorage.setItem("name", this.name.value.trim()); this.rename(); };
        this.name.onkeydown = (e) => { if (e.key === "Enter") this.name.blur(); };
        for (const [value, text] of [[PLAY_ARENAS, "Arenas: last one standing"], [PLAY_TOGETHER, "All together"], [PLAY_VERSUS, "Everything against each other"], [PLAY_ALL, "Everything"]] as const) {
            this.playlist.append(new Option(text, String(value)));
        }
        for (let level = 1; level < LEVEL_COUNT; level++) this.playlist.append(new Option(`Only ${levelTitle(level)}`, String(level)));
        for (const points of [1, 3, 5, 10, 20]) this.target.append(new Option(String(points), String(points)));
        this.playlist.onchange = this.target.onchange = () => {
            this.chosenAt = performance.now();
            this.director?.choose(Number(this.playlist.value), Number(this.target.value));
            this.playlist.blur();
            this.target.blur();
        };
        const field = (text: string, input: HTMLElement) => {
            const label = make("label", "field");
            label.append(make("span", "", text), input);
            return label;
        };
        this.settings.append(field("What to play", this.playlist), field("Points to win", this.target), field("Bots", this.bots));
        this.during.append(button("Skip level", () => { this.director?.skip(); this.open = false; }),
            button("Back to lobby", () => { this.director?.backToLobby(); this.open = false; }));

        const mute = button(this.sound.muted ? "Off" : "On", () => { mute.textContent = this.sound.toggle() ? "Off" : "On"; });
        const keys = make("table");
        for (const row of [
            ["", "Mouse", "Arrow keys", "Gamepad"], ["Move", "A D", "← →", "Left stick"], ["Jump", "Space, W", "↑", "A"],
            ["Punch, shoot", "Left button", ".", "X, right trigger"], ["Block", "E", "M", "Left trigger"],
            ["Grab, throw", "Right button", ",", "B"], ["Climb", "Hold right button", "Hold ,", "Hold B"],
        ]) {
            const line = make("tr");
            for (const [i, text] of row.entries()) line.append(make(i === 0 ? "th" : "td", "", text));
            keys.append(line);
        }
        const sheet = make("div", "sheet");
        const last = make("div", "row");
        last.append(this.leave, button("Close", () => this.toggle(), "main"));
        sheet.append(this.during, field("Your name", this.name), this.settings, field("Sound", mute), keys, last);
        this.shade.append(sheet);
        this.shade.onclick = (e) => { if (e.target === this.shade) this.toggle(); };
    }

    private async openRoom(): Promise<void> {
        this.busy = true;
        this.tell("Opening a room...");
        const result = await Session.open();
        this.busy = false;
        if (result.ok) this.enter();
        else this.tell(result.message || "The room could not be opened.", true);
    }

    private async join(): Promise<void> {
        const code = this.code.value.trim();
        if (!code) return;
        this.busy = true;
        this.tell("Joining...");
        const result = await Session.join(code);
        this.busy = false;
        if (result.ok) this.enter();
        else this.tell(result.message || "Joining didn't work.", true);
    }

    private async copy(): Promise<void> {
        const link = `${location.origin}${location.pathname}?join=${encodeURIComponent(Session.room)}`;
        try {
            await navigator.clipboard.writeText(link);
            this.copied.textContent = "Copied";
            setTimeout(() => { this.copied.textContent = "Copy invite link"; }, 1500);
        } catch {
            prompt("Send this link to your friends:", link);
        }
    }

    private mine(): Member[] {
        return this.members.filter((m) => !m.dummy && m.isOwner);
    }

    private rename(): void {
        const name = this.name.value.trim();
        const first = this.mine().find((m) => m.seat === 0);
        if (name && first && first.name !== name) first.rename(name);
    }

    update(members: readonly Member[]): void {
        this.members = members;
        const lobby = Round.phase === Phase.Lobby;
        const first = this.mine().find((m) => m.seat === 0);
        if (first && first !== this.named) {
            this.named = first;
            this.rename();
        }
        const { room, player } = this.sim.status;
        this.title.hidden = this.started;
        this.host.disabled = this.busy;
        this.dock.hidden = !this.started || !lobby;
        this.roomRow.hidden = !this.started || room === "" || !lobby;
        this.gear.hidden = !this.started;
        this.shade.hidden = !this.started || !this.open;
        say(this.room, room);

        const leads = Director.leader === player;
        const leader = members.find((m) => !m.dummy && m.owner === Director.leader);
        this.begin.hidden = !leads;
        this.waiting.hidden = leads;
        say(this.waiting, `${leader?.name ?? "Somebody"} starts the match`);
        this.settings.hidden = !lobby || !leads;
        this.during.hidden = lobby || !leads;
        this.leave.hidden = room === "";
        // A choice takes a moment to get into the match. Until then the old one must not come back
        const settled = performance.now() - this.chosenAt > 700;
        if (settled && document.activeElement !== this.playlist) this.playlist.value = String(Director.playlist);
        if (settled && document.activeElement !== this.target) this.target.value = String(Director.target);
        say(this.bots, Round.fierce ? "They fight" : "They stand still");
        if (!this.dock.hidden) this.showCards(members, leads);
    }

    /** A card for everybody, one that says how to join, and one that adds a bot. */
    private showCards(members: readonly Member[], leads: boolean): void {
        const teams = Director.playlist > PLAY_ARENAS && Director.playlist !== PLAY_TOGETHER;
        const state = JSON.stringify([this.devices.seats, members.map((m) => [m.tint, m.name, m.team, m.isOwner]), leads, teams]);
        if (state === this.cardsShown) return;
        this.cardsShown = state;
        this.cards.replaceChildren();
        const card = (color: string, name: string, note: string) => {
            const root = make("div", "card");
            root.style.setProperty("--tint", color);
            root.append(make("i"), make("b", "", name), make("small", "", note));
            this.cards.append(root);
            return root;
        };
        const lastBot = members.filter((m) => m.dummy).at(-1);
        for (const member of members) {
            const own = !member.dummy && member.isOwner;
            const device = own ? this.devices.seats[member.seat] : null;
            const made = card(tintOf(member.tint), member.name, device ? DEVICE_NAMES(device) : member.dummy ? "Bot" : "Online");
            const away = (label: string, press: () => void) => {
                const x = button("×", press, "away");
                x.setAttribute("aria-label", label);
                made.append(x);
            };
            if (own && member.seat > 0) away(`Remove ${member.name}`, () => this.devices.free(member.seat));
            if (leads && member === lastBot) away("Remove bot", () => this.director?.removeDummy());
            if (own && teams) made.append(button(member.team === 0 ? "Orange team" : "Blue team", () => member.switchTeam(), "team"));
        }
        if (members.length >= MAX_MEMBERS) return;
        if (this.devices.seats.includes(null)) card("transparent", "Join in", "Enter, or A on a gamepad").classList.add("free");
        if (leads) this.cards.append(button("+ Bot", () => this.director?.addDummy(), "card add"));
    }
}
