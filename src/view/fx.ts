// The match calls these where something happens, from View(() => ...). What they show and play is this computer's alone:
// effects.ts and sound.ts listen here, so the match depends on neither.
type Effects = {
    hit(x: number, y: number, power: number): void;
    knockout(x: number, y: number, tint: number): void;
    swing(x: number, y: number): void;
    grab(x: number, y: number): void;
    jump(x: number, y: number): void;
    land(x: number, y: number): void;
    bounce(x: number, y: number): void;
    shot(x: number, y: number, angle: number, kick: number): void;
    /** Something was blocked. */
    clang(x: number, y: number): void;
    spark(x: number, y: number): void;
    fuse(x: number, y: number): void;
    blast(x: number, y: number, radius: number): void;
    appear(x: number, y: number): void;
    checkpoint(x: number, y: number): void;
};

const listeners: Partial<Effects>[] = [];

/** Hears every effect it has a function for. */
export function onEffect(listener: Partial<Effects>): void {
    listeners.push(listener);
}

function tell<K extends keyof Effects>(name: K) {
    return (...args: Parameters<Effects[K]>): void => {
        for (const listener of listeners) (listener[name] as ((...a: Parameters<Effects[K]>) => void) | undefined)?.(...args);
    };
}

export const fx: Effects = {
    hit: tell("hit"), knockout: tell("knockout"), swing: tell("swing"), grab: tell("grab"), jump: tell("jump"),
    land: tell("land"), bounce: tell("bounce"), shot: tell("shot"), clang: tell("clang"), spark: tell("spark"), fuse: tell("fuse"),
    blast: tell("blast"), appear: tell("appear"), checkpoint: tell("checkpoint"),
};
