// Every sound is made here from tones and noise, so there are no files to load.
import { onEffect } from "./fx.js";

export class Sound {
    private context: AudioContext | null = null;
    private out: GainNode | null = null;
    private noise: AudioBuffer | null = null;
    private readonly last = new Map<string, number>();
    muted = localStorage.getItem("muted") === "1";

    constructor() {
        // A browser lets a page make sounds only once somebody pressed something
        const wake = () => { this.wake(); };
        addEventListener("pointerdown", wake, { once: true });
        addEventListener("keydown", wake, { once: true });
        onEffect({
            hit: (_x, _y, power) => { this.hiss("hit", 0.09, 900, 0.35 + power * 0.02); this.tone("thump", 150, 55, 0.12, "sine", 0.5); },
            knockout: () => { this.tone("out", 420, 70, 0.5, "square", 0.16); this.hiss("outn", 0.25, 500, 0.4); },
            swing: () => this.hiss("swing", 0.08, 2600, 0.12),
            grab: () => this.tone("grab", 520, 760, 0.05, "triangle", 0.16),
            jump: () => this.tone("jump", 240, 430, 0.1, "sine", 0.16),
            land: () => this.hiss("land", 0.08, 300, 0.3),
            bounce: () => this.tone("bounce", 180, 620, 0.2, "sine", 0.3),
            shot: (_x, _y, _angle, kick) => {
                const deep = Math.min(1, kick / 12);
                this.tone("shot", 700 - deep * 450, 90 - deep * 45, 0.1 + deep * 0.16, "sawtooth", 0.14 + deep * 0.2);
                this.hiss("shotn", 0.06 + deep * 0.2, 2600 - deep * 1900, 0.25 + deep * 0.5);
            },
            clang: () => { this.tone("clang", 1500, 1100, 0.22, "triangle", 0.28); this.tone("clang2", 2300, 2100, 0.12, "square", 0.06); },
            spark: () => this.hiss("spark", 0.04, 4000, 0.15),
            fuse: () => this.hiss("fuse", 0.5, 5000, 0.12),
            blast: () => { this.hiss("blast", 0.7, 260, 1); this.tone("boom", 110, 28, 0.6, "sine", 0.9); },
            appear: () => this.tone("appear", 330, 660, 0.12, "sine", 0.1),
            checkpoint: () => this.tune([523, 659, 784]),
        });
    }

    toggle(): boolean {
        this.muted = !this.muted;
        localStorage.setItem("muted", this.muted ? "1" : "0");
        if (this.out) this.out.gain.value = this.muted ? 0 : 0.5;
        return this.muted;
    }

    beep(high: boolean): void { this.tone("beep", high ? 880 : 440, high ? 880 : 440, high ? 0.35 : 0.12, "triangle", 0.3); }
    win(): void { this.tune([523, 659, 784, 1047]); }
    lose(): void { this.tune([392, 330, 262]); }

    private wake(): void {
        if (this.context) return;
        const context = this.context = new AudioContext();
        this.out = context.createGain();
        this.out.gain.value = this.muted ? 0 : 0.5;
        this.out.connect(context.destination);
        this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    /** A volume that falls to nothing, or null if this sound was just made. */
    private fade(name: string, seconds: number, loud: number, wait = 0): { gain: GainNode; at: number } | null {
        const { context, out } = this;
        if (!context || !out || context.state !== "running") return null;
        const now = context.currentTime;
        if (now - (this.last.get(name) ?? -1) < 0.04) return null;
        this.last.set(name, now);
        const gain = context.createGain(), at = now + wait;
        gain.gain.setValueAtTime(loud, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
        gain.connect(out);
        return { gain, at };
    }

    private tone(name: string, from: number, to: number, seconds: number, type: OscillatorType, loud: number, wait = 0): void {
        const made = this.fade(name, seconds, loud, wait);
        if (!made) return;
        const tone = this.context!.createOscillator();
        tone.type = type;
        tone.frequency.setValueAtTime(from, made.at);
        tone.frequency.exponentialRampToValueAtTime(to, made.at + seconds);
        tone.connect(made.gain);
        tone.start(made.at);
        tone.stop(made.at + seconds);
    }

    private hiss(name: string, seconds: number, pitch: number, loud: number): void {
        const made = this.fade(name, seconds, Math.min(1, loud));
        if (!made) return;
        const source = this.context!.createBufferSource(), filter = this.context!.createBiquadFilter();
        source.buffer = this.noise;
        filter.type = "bandpass";
        filter.frequency.value = pitch;
        filter.Q.value = 0.8;
        source.connect(filter).connect(made.gain);
        source.start(made.at, Math.random() * 0.3, seconds);
    }

    private tune(notes: number[]): void {
        for (const [i, note] of notes.entries()) this.tone(`tune${i}`, note, note, 0.28, "triangle", 0.25, i * 0.11);
    }
}
