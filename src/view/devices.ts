// Who plays with what at this computer. A device takes a seat when its player presses jump or start, and what it does goes
// into that seat of the match's input.
import { Vec2 } from "@purrnet/cheetah";
import { Controls } from "../sim/controls.js";
import { ARM_LENGTH, MAX_SEATS } from "../sim/tuning.js";

/** What a device says in one frame. */
type Pad = { move: Vec2; aim: Vec2; jump: boolean; hit: boolean; grab: boolean; block: boolean };

export type DeviceId = "mouse" | "arrows" | `pad${number}`;

export const DEVICE_NAMES = (id: DeviceId): string =>
    id === "mouse" ? "Keyboard and mouse" : id === "arrows" ? "Arrow keys" : `Gamepad ${Number(id.slice(3)) + 1}`;

const still = (): Pad => ({ move: Vec2.zero, aim: Vec2.zero, jump: false, hit: false, grab: false, block: false });

export class Devices {
    /** The device of each seat. The first seat takes whatever is used first. */
    readonly seats: (DeviceId | null)[] = ["mouse", null, null, null];
    /** A device without a seat wants one. */
    onJoin: (seat: number) => void = () => {};
    onLeave: (seat: number) => void = () => {};
    onMenu: () => void = () => {};

    private readonly keys = new Set<string>();
    /** Keys and buttons that went down since the last frame, so a short tap isn't lost. */
    private readonly taps = new Set<string>();
    private readonly pointer = { x: 0, y: 0 };
    private readonly before = new Map<string, boolean>();
    private readonly input = new Controls();
    private firstUsed = false;

    constructor(private readonly canvas: HTMLElement) {
        addEventListener("keydown", (e) => {
            if (typing(e.target)) return;
            if (e.code === "Escape" && !e.repeat) this.onMenu();
            if (/^(Arrow|Space|Tab|Slash|Quote)/.test(e.code)) e.preventDefault();
            if (e.repeat) return;
            this.press(e.code);
        });
        addEventListener("keyup", (e) => this.keys.delete(e.code));
        addEventListener("blur", () => this.keys.clear());
        addEventListener("pointermove", (e) => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; });
        // Not pointerdown: that one says nothing about a second button while the first is held
        canvas.addEventListener("mousedown", (e) => { this.press(`Mouse${e.button}`); });
        addEventListener("mouseup", (e) => this.keys.delete(`Mouse${e.button}`));
        addEventListener("contextmenu", (e) => { if (e.target === canvas) e.preventDefault(); });
    }

    private press(code: string): void {
        this.keys.add(code);
        this.taps.add(code);
    }

    private down(...codes: string[]): boolean {
        return codes.some((code) => this.keys.has(code) || this.taps.has(code));
    }

    /** Reads every device, once a frame. `shoulder` says where a seat's fighter is, `toWorld` where the pointer is. */
    read(shoulder: (seat: number) => Vec2 | null, toWorld: (x: number, y: number) => Vec2): Controls {
        const pads = new Map<DeviceId, Pad>();
        pads.set("mouse", this.mouse(shoulder(this.seats.indexOf("mouse")), toWorld));
        pads.set("arrows", this.arrows());
        for (const pad of navigator.getGamepads()) {
            if (pad?.connected && pad.mapping === "standard") pads.set(`pad${pad.index}`, this.gamepad(pad));
        }
        this.takeSeats(pads);
        for (let seat = 0; seat < MAX_SEATS; seat++) {
            const id = this.seats[seat];
            const pad = (id && pads.get(id)) || still();
            this.write(seat, pad);
        }
        this.taps.clear();
        return this.input;
    }

    /** Frees a seat's device. */
    free(seat: number): void {
        this.seats[seat] = null;
        this.onLeave(seat);
    }

    private takeSeats(pads: Map<DeviceId, Pad>): void {
        if (this.seats[0] === "mouse" && this.down("KeyA", "KeyD", "Mouse0", "Mouse2")) this.firstUsed = true;
        for (const [id, pad] of pads) {
            const start = id === "arrows" ? this.down("Enter") : id === "mouse" ? this.down("Space") : pad.jump;
            const was = this.before.get(id) ?? false;
            this.before.set(id, start);
            if (!start || was || this.seats.includes(id)) {
                if (start && this.seats[0] === id) this.firstUsed = true;
                continue;
            }
            // Until the first seat was used, whoever starts takes it: somebody alone with a gamepad
            if (!this.firstUsed) {
                this.firstUsed = true;
                this.seats[0] = id;
                continue;
            }
            const seat = this.seats.indexOf(null);
            if (seat < 0) continue;
            this.seats[seat] = id;
            this.onJoin(seat);
        }
    }

    private mouse(shoulder: Vec2 | null, toWorld: (x: number, y: number) => Vec2): Pad {
        const x = (this.down("KeyD") ? 1 : 0) - (this.down("KeyA") ? 1 : 0);
        const y = (this.down("KeyW") ? 1 : 0) - (this.down("KeyS") ? 1 : 0);
        const rect = this.canvas.getBoundingClientRect();
        const at = toWorld((this.pointer.x - rect.left) / rect.width * 2 - 1, 1 - (this.pointer.y - rect.top) / rect.height * 2);
        const grab = this.down("Mouse2");
        let aim = shoulder ? at.sub(shoulder).scale(1 / ARM_LENGTH) : Vec2.zero;
        if (aim.length() > 1) aim = aim.normalized();
        return {
            move: new Vec2(x, y), aim, hit: this.down("Mouse0"), grab, block: this.down("KeyE", "KeyF", "ShiftLeft"),
            // Up jumps too, except while holding on, where it climbs
            jump: this.down("Space") || (!grab && this.down("KeyW")),
        };
    }

    private arrows(): Pad {
        const x = (this.down("ArrowRight") ? 1 : 0) - (this.down("ArrowLeft") ? 1 : 0);
        const y = (this.down("ArrowUp") ? 1 : 0) - (this.down("ArrowDown") ? 1 : 0);
        const move = new Vec2(x, y);
        const grab = this.down("Comma", "Numpad2");
        return {
            move, aim: move.length() > 1 ? move.normalized() : move, hit: this.down("Period", "Numpad1"), grab, block: this.down("KeyM", "Numpad3"),
            jump: this.down("ShiftRight", "Slash", "Numpad0") || (!grab && this.down("ArrowUp")),
        };
    }

    private gamepad(pad: Gamepad): Pad {
        const stick = (i: number): Vec2 => {
            const v = new Vec2(pad.axes[i] ?? 0, -(pad.axes[i + 1] ?? 0));
            const long = v.length();
            return long < 0.22 ? Vec2.zero : v.scale(Math.min(1, (long - 0.22) / 0.7) / long);
        };
        const button = (...which: number[]): boolean => which.some((i) => (pad.buttons[i]?.value ?? 0) > 0.35);
        const x = (button(15) ? 1 : 0) - (button(14) ? 1 : 0);
        const y = (button(12) ? 1 : 0) - (button(13) ? 1 : 0);
        const move = x !== 0 || y !== 0 ? new Vec2(x, y) : stick(0);
        const look = stick(2);
        const menu = button(9);
        if (menu && !this.before.get(`menu${pad.index}`) && this.seats.includes(`pad${pad.index}`)) this.onMenu();
        this.before.set(`menu${pad.index}`, menu);
        // Without the right stick, the arms go where the left one points
        return { move, aim: look.length() > 0 ? look : move, jump: button(0), hit: button(2, 7), grab: button(1, 5), block: button(4, 6) };
    }

    private write(seat: number, pad: Pad): void {
        const i = this.input as unknown as Record<string, unknown>;
        i[`move${seat}`] = pad.move;
        i[`aim${seat}`] = pad.aim;
        i[`jump${seat}`] = pad.jump;
        i[`hit${seat}`] = pad.hit;
        i[`grab${seat}`] = pad.grab;
        i[`block${seat}`] = pad.block;
    }
}

const typing = (target: EventTarget | null): boolean =>
    target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
