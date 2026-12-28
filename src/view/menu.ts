// The panel: rooms, who sits where, what is played, and the controls. Open in the lobby, and with Escape at any time.
import { Session } from "@purrnet/cheetah";
import type { Simulation } from "@purrnet/three";
import { Director, PLAY_ALL, PLAY_TOGETHER, PLAY_VERSUS } from "../sim/director.js";
import { LEVEL_COUNT } from "../sim/levels/index.js";
import type { Member } from "../sim/member.js";
import { Phase, Round } from "../sim/round.js";
import { MAX_MEMBERS } from "../sim/tuning.js";
import { DEVICE_NAMES, type Devices } from "./devices.js";
import { make } from "./hud.js";
import type { Sound } from "./sound.js";
import { levelTitle } from "./words.js";

const say = (element: HTMLElement, text: string): void => { if (element.textContent !== text) element.textContent = text; };

export class Menu {
    private readonly panel = make("div", "panel");
    private readonly opener = make("button", "open", "Menu");
    private open = true;
    private lastPhase: Phase = Phase.Lobby;

    private readonly note = make("p", "note");
    private readonly roomRow = make("div", "row");
    private readonly room = make("span", "code grow");
    private readonly joinRow = make("div", "row");
    private readonly code = make("input");
    private readonly host = make("button", "main", "Play online");
    private readonly leave = make("button", "", "Leave");
    private readonly name = make("input");
    private readonly seats = make("div");
    private readonly playlist = make("select");
    private readonly target = make("select");
    private readonly begin = make("button", "main", "Start");
    private readonly waiting = make("p", "note");
    private readonly settings = make("div");
    private readonly dummies = make("div", "row");
    private readonly bots = make("button", "", "They fight");
    private readonly during = make("div", "row");
    private seatsShown = "";
    private busy = false;
    private chosenAt = -1000;

    constructor(root: HTMLElement, private readonly sim: Simulation, private readonly devices: Devices, private readonly sound: Sound) {
        root.append(this.panel, this.opener);
        this.build();
        this.opener.onclick = () => this.toggle();
        devices.onMenu = () => this.toggle();
        Session.onDisconnected(({ message }) => {
            this.tell(message || "You left the room.", Boolean(message));
            // Nobody stays without a match: go on alone
            if (sim.status.state === "offline") Session.start();
        });
    }

    toggle(open = !this.open): void {
        this.open = open;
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
        const section = (title: string, ...parts: HTMLElement[]) => {
            const made = make("section");
            made.append(make("h2", "", title), ...parts);
            return made;
        };
        const button = (text: string, press: () => void, className = "") => {
            const made = make("button", className, text);
            made.onclick = () => { made.blur(); press(); };
            return made;
        };

        // Online
        this.code.placeholder = "Room code";
        this.code.maxLength = 24;
        this.code.setAttribute("aria-label", "Room code");
        const join = button("Join", () => void this.join());
        this.code.onkeydown = (e) => { if (e.key === "Enter") void this.join(); };
        this.code.classList.add("grow");
        this.joinRow.append(this.code, join);
        this.host.onclick = () => { this.host.blur(); void this.openRoom(); };
        this.leave.onclick = () => Session.leave();
        this.roomRow.append(this.room, button("Copy link", () => void this.copy()), this.leave);
        const online = section("Online", this.host, this.joinRow, this.roomRow, this.note);
        this.joinRow.style.marginTop = "8px";

        // Here
        this.name.maxLength = 14;
        this.name.setAttribute("aria-label", "Your name");
        this.name.value = localStorage.getItem("name") ?? "";
        this.name.placeholder = "Your name";
        this.name.onchange = () => { localStorage.setItem("name", this.name.value.trim()); this.rename(); };
        this.name.onkeydown = (e) => { if (e.key === "Enter") this.name.blur(); };
        const here = section("At this computer", this.name, this.seats);

        // The match
        for (const [value, text] of [[PLAY_ALL, "A mix of everything"], [PLAY_VERSUS, "Against each other"], [PLAY_TOGETHER, "All together"]] as const) {
            this.playlist.append(new Option(text, String(value)));
        }
        for (let level = 1; level < LEVEL_COUNT; level++) this.playlist.append(new Option(`Only: ${levelTitle(level)}`, String(level)));
        for (const points of [1, 3, 5, 10]) this.target.append(new Option(points === 1 ? "1 point wins" : `${points} points win`, String(points)));
        this.playlist.setAttribute("aria-label", "What to play");
        this.target.setAttribute("aria-label", "Points to win");
        this.playlist.onchange = this.target.onchange = () => {
            this.chosenAt = performance.now();
            this.director?.choose(Number(this.playlist.value), Number(this.target.value));
            this.playlist.blur();
            this.target.blur();
        };
        this.dummies.append(make("span", "grow", "Bots"), this.bots, button("−", () => this.director?.removeDummy()), button("+", () => this.director?.addDummy()));
        this.bots.onclick = () => { this.bots.blur(); this.director?.bots(!Round.fierce); };
        this.begin.onclick = () => { this.begin.blur(); this.director?.begin(); };
        this.settings.style.cssText = "display:grid;gap:8px";
        this.settings.append(this.playlist, this.target, this.dummies, this.begin);
        this.during.append(button("Skip level", () => this.director?.skip()), button("Back to playground", () => this.director?.backToLobby()));
        const match = section("Match", this.settings, this.during, this.waiting);

        // Controls
        const keys = make("dl");
        for (const [what, how] of [
            ["Move", "A D, or left stick"], ["Jump", "Space or W, or A. Off walls too"], ["Aim", "Mouse, or right stick"],
            ["Punch, use", "Left mouse button, or X or the right trigger. Hold it to go on"],
            ["Grab, throw", "Right mouse button, or B or the left trigger. Press again to throw"],
            ["Climb", "Hold grab at a wall, a rope or a ledge, and move"], ["Get free", "Tap jump when somebody holds you"], ["Drop down", "S on a wooden ledge"],
            ["Second player", "Enter for arrow keys: period punches, comma grabs, right Shift jumps. Or press A on a gamepad"],
        ] as const) keys.append(make("dt", "", what), make("dd", "", how));
        const mute = button(this.sound.muted ? "Sound: off" : "Sound: on", () => { mute.textContent = this.sound.toggle() ? "Sound: off" : "Sound: on"; });
        const controls = section("Controls", keys, mute);
        mute.style.marginTop = "10px";

        const head = make("div");
        head.append(make("h1", "", "Stick Together"), make("p", "", "Grab the world, or each other."));
        this.panel.append(head, online, match, here, controls);
    }

    private async openRoom(): Promise<void> {
        this.busy = true;
        this.tell("Opening a room...");
        const result = await Session.open();
        this.busy = false;
        this.tell(result.ok ? "Send the code or the link to your friends." : result.message || "The room could not be opened.", !result.ok);
    }

    private async join(): Promise<void> {
        const code = this.code.value.trim();
        if (!code) return;
        this.busy = true;
        this.tell("Joining...");
        this.code.blur();
        const result = await Session.join(code);
        this.busy = false;
        this.tell(result.ok ? "You're in." : result.message || "Joining didn't work.", !result.ok);
    }

    private async copy(): Promise<void> {
        const link = `${location.origin}${location.pathname}?join=${encodeURIComponent(Session.room)}`;
        try {
            await navigator.clipboard.writeText(link);
            this.tell("Link copied.");
        } catch {
            this.tell(link);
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

    private members: readonly Member[] = [];
    private named: Member | undefined;

    update(members: readonly Member[]): void {
        this.members = members;
        const lobby = Round.phase === Phase.Lobby;
        if (Round.phase !== this.lastPhase) {
            // The panel gets out of the way when a match starts, and is back in the lobby
            if (this.lastPhase === Phase.Lobby) this.toggle(false);
            else if (lobby) this.toggle(true);
            this.lastPhase = Round.phase;
        }
        this.panel.hidden = !this.open;
        this.opener.hidden = this.open;

        const first = this.mine().find((m) => m.seat === 0);
        if (first && first !== this.named) {
            this.named = first;
            this.rename();
        }
        if (!this.open) return;

        const { room, player } = this.sim.status;
        this.host.hidden = this.joinRow.hidden = room !== "";
        this.host.disabled = this.busy;
        this.roomRow.hidden = room === "";
        say(this.room, room);

        const leads = Director.leader === player;
        this.settings.hidden = !lobby || !leads;
        this.during.hidden = lobby || !leads;
        const leader = members.find((m) => !m.dummy && m.owner === Director.leader);
        this.waiting.hidden = leads;
        say(this.waiting, lobby ? `${leader?.name ?? "Somebody"} chooses what is played and starts.` : `${leader?.name ?? "Somebody"} leads this match.`);
        // A choice takes a moment to get into the match. Until then the old one must not come back
        const settled = performance.now() - this.chosenAt > 700;
        if (settled && document.activeElement !== this.playlist) this.playlist.value = String(Director.playlist);
        if (settled && document.activeElement !== this.target) this.target.value = String(Director.target);
        say(this.bots, Round.fierce ? "They fight" : "They stand still");
        this.showSeats(members);
    }

    private showSeats(members: readonly Member[]): void {
        const mine = this.mine();
        const state = JSON.stringify([this.devices.seats, mine.map((m) => [m.seat, m.name, m.team]), members.length]);
        if (state === this.seatsShown) return;
        this.seatsShown = state;
        this.seats.replaceChildren();
        for (const [seat, device] of this.devices.seats.entries()) {
            const member = mine.find((m) => m.seat === seat);
            if (!device && !member) continue;
            const row = make("div", "seat");
            row.append(make("span", "", `${member?.name ?? "Watching"}: ${device ? DEVICE_NAMES(device) : "no device"}`));
            const tools = make("span", "row");
            if (member) {
                const team = make("button", "", member.team === 0 ? "Orange team" : "Blue team");
                team.title = "Only counts in levels with teams";
                team.onclick = () => { team.blur(); member.switchTeam(); };
                tools.append(team);
            }
            if (seat > 0) {
                const out = make("button", "", "Out");
                out.onclick = () => this.devices.free(seat);
                tools.append(out);
            }
            row.append(tools);
            this.seats.append(row);
        }
        if (members.length >= MAX_MEMBERS) this.seats.append(make("p", "note", "The match is full."));
    }
}
