// What one computer sends each tick. Cheetah knows one player per computer, so everybody who shares a computer sits in a
// "seat" of the same input. src/view/devices.ts fills the seats from the keyboard, the mouse and the gamepads.
import { absolute, dontExtrapolate, Input, Vec2 } from "@purrnet/cheetah";

export class Controls extends Input {
    move0 = Vec2.zero;
    move1 = Vec2.zero;
    move2 = Vec2.zero;
    move3 = Vec2.zero;

    // Where the arms reach, from the shoulder: length 0 is relaxed, 1 is stretched out
    @absolute aim0 = Vec2.zero;
    @absolute aim1 = Vec2.zero;
    @absolute aim2 = Vec2.zero;
    @absolute aim3 = Vec2.zero;

    @dontExtrapolate jump0 = false;
    @dontExtrapolate jump1 = false;
    @dontExtrapolate jump2 = false;
    @dontExtrapolate jump3 = false;

    @dontExtrapolate hit0 = false;
    @dontExtrapolate hit1 = false;
    @dontExtrapolate hit2 = false;
    @dontExtrapolate hit3 = false;

    // Bounces shots back and stops punches
    block0 = false;
    block1 = false;
    block2 = false;
    block3 = false;

    grab0 = false;
    grab1 = false;
    grab2 = false;
    grab3 = false;
}
