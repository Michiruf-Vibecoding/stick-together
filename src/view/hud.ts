// What lies over the picture: the goal, the clock, the scores, names, and the words when a round starts and ends.
import * as THREE from "three";
import { Director } from "../sim/director.js";
import type { Member } from "../sim/member.js";
import { GoalKind, NO_SIDE, Phase, Round, Teaming } from "../sim/round.js";
import type { Sound } from "./sound.js";
import type { Stage } from "./stage.js";
import { goalWords, levelTitle, TEAMS, teamingWords, tintOf, winnerWords } from "./words.js";

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

/** Changes text only when it's another, so the page isn't laid out again each frame. */
const say = (element: HTMLElement, text: string): void => { if (element.textContent !== text) element.textContent = text; };

export class Hud {
    private readonly goal = make("div", "goal");
    private readonly clock = make("div", "clock");
    private readonly scores = make("div", "scores");
    private readonly big = make("div", "big");
    private readonly bigText = make("strong");
    private readonly bigNote = make("span");
    private readonly chips = new Map<Member, { root: HTMLElement; name: HTMLElement; score: HTMLElement; bar: HTMLElement }>();
    private readonly labels = new Map<Member, HTMLElement>();
    private phase: Phase = Phase.Lobby;
    private counted = 0;

    constructor(private readonly root: HTMLElement, private readonly stage: Stage, private readonly sound: Sound) {
        const top = make("div", "top");
        top.append(this.goal, this.clock);
        this.big.append(this.bigText, this.bigNote);
        root.append(top, this.scores, this.big);
    }

    /** `heads` says where to write each member's name, `standing` who is up: both by color. */
    update(members: readonly Member[], heads: ReadonlyMap<number, THREE.Vector3>, standing: ReadonlySet<number>): void {
        const { phase, timer, teaming, winner } = Round;
        // In an arena everybody knows what to do, and the clock only matters at the end
        const arena = Round.goal === GoalKind.Survive;
        this.goal.hidden = phase === Phase.Lobby || arena;
        this.scores.hidden = phase === Phase.Lobby;
        say(this.goal, goalWords(Round.goal, teaming));
        const timed = phase === Phase.Playing && timer >= 0 && (!arena || timer < 900);
        this.clock.hidden = !timed;
        if (timed) {
            const left = Math.ceil(timer / 60);
            say(this.clock, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
            this.clock.classList.toggle("late", left <= 10);
        }
        this.showScores(members, standing);
        this.showNames(members, heads);
        this.showBig(members);

        if (phase !== this.phase) {
            if (phase === Phase.Playing) this.sound.beep(true);
            if (phase === Phase.Decided) {
                if (winner !== NO_SIDE && winner >= 0) this.sound.win();
                else this.sound.lose();
            }
            if (phase === Phase.Finished) this.sound.win();
            this.phase = phase;
        }
    }

    private showBig(members: readonly Member[]): void {
        const { phase, timer, teaming, winner } = Round;
        let text = "", note = "", color = "#ffffff";
        if (phase === Phase.Countdown) {
            const left = Math.ceil(timer / 60);
            const arena = Round.goal === GoalKind.Survive;
            text = left > 2 || arena ? levelTitle(Round.level) : String(left);
            note = arena && Round.number > 1 ? "" : `${goalWords(Round.goal, teaming)} (${teamingWords(teaming)})`;
            if (!arena && left !== this.counted && left <= 2 && left > 0) this.sound.beep(false);
            this.counted = left;
        } else if (phase === Phase.Decided) {
            ({ text, color } = winnerWords(winner, teaming, members));
            note = "";
        } else if (phase === Phase.Finished) {
            const best = Math.max(...members.map((m) => m.score));
            const winners = members.filter((m) => m.score === best);
            text = winners.length === members.length && members.length > 1 ? "Everybody wins the match!" : `${winners.map((m) => m.name).join(" and ")} won the match`;
            color = winners.length === 1 ? tintOf(winners[0]!.tint) : "#ffd84a";
            note = "Back to the lobby in a moment";
        }
        this.big.hidden = text === "";
        say(this.bigText, text);
        say(this.bigNote, note);
        this.bigText.style.color = color;
    }

    private showScores(members: readonly Member[], standing: ReadonlySet<number>): void {
        for (const [member, chip] of this.chips) {
            if (members.includes(member)) continue;
            chip.root.remove();
            this.chips.delete(member);
        }
        const measured = Round.goal === GoalKind.Hold && Round.need > 0;
        for (const member of members) {
            let chip = this.chips.get(member);
            if (!chip) {
                const root = make("div", "chip"), name = make("b"), score = make("span"), bar = make("u");
                root.append(make("i"), name, score, bar);
                this.scores.append(root);
                this.chips.set(member, chip = { root, name, score, bar });
            }
            const color = Round.teaming === Teaming.Teams ? TEAMS[member.team]! : tintOf(member.tint);
            chip.root.style.setProperty("--tint", color);
            chip.root.classList.toggle("mine", !member.dummy && member.isOwner);
            chip.root.classList.toggle("down", Round.phase === Phase.Playing && !standing.has(member.tint));
            say(chip.name, member.name);
            say(chip.score, String(member.score));
            chip.bar.style.width = measured ? `${Math.min(100, member.progress / Round.need * 100)}%` : "0";
        }
    }

    private showNames(members: readonly Member[], heads: ReadonlyMap<number, THREE.Vector3>): void {
        for (const [member, label] of this.labels) {
            if (heads.has(member.tint) && members.includes(member)) continue;
            label.remove();
            this.labels.delete(member);
        }
        const quiet = Round.phase === Phase.Playing;
        for (const member of members) {
            const head = heads.get(member.tint);
            if (!head) continue;
            let label = this.labels.get(member);
            if (!label) {
                this.labels.set(member, label = make("div", "label"));
                this.root.append(label);
            }
            // While playing only your own carry their name
            label.hidden = quiet && (member.dummy || !member.isOwner);
            say(label, member.name);
            const at = this.stage.toPage(head);
            label.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
        }
    }
}
