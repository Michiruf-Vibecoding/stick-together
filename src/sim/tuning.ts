// Numbers that shape how the game feels. Plain literals only: both the match and the page read them.
// Distances are meters, times are ticks (60 a second) unless a name says otherwise.

// Collision layers
export const L_WORLD = 1;
export const L_LEDGE = 2;
export const L_PROP = 4;
export const L_TORSO = 8;
export const L_HAND = 16;
export const L_ITEM = 32;
export const L_ROPE = 64;

/** What a hand can hold: world, ledges, props, torsos, items and ropes. */
export const GRABBABLE = 111;
/** What a standing fighter stands on: world, ledges, props and torsos. */
export const STANDABLE = 15;
/** What a punch, a bat or a blast reaches: props, torsos and items. */
export const STRIKABLE = 44;
/** What a flying item bumps into: world, ledges, props, torsos and items. */
export const ITEM_MEETS = 47;

export const GRAVITY = 25;

// Body
export const TORSO_MASS = 0.9;
export const HAND_MASS = 0.16;
/** From the middle of the torso to the ground while standing. */
export const RIDE_HEIGHT = 1;
export const SHOULDER_Y = 0.24;
export const HEAD_Y = 0.62;
export const HEAD_RADIUS = 0.21;

// Moving
export const RUN_SPEED = 7.5;
export const GROUND_ACCEL = 1.1;
export const AIR_ACCEL = 0.42;
export const SWING_ACCEL = 0.2;
export const JUMP_SPEED = 11.5;
export const HOP_SPEED = 7;
export const COYOTE = 6;
export const JUMP_BUFFER = 7;

// Arms
export const ARM_LENGTH = 1.05;
export const HAND_RADIUS = 0.13;
export const GRIP_REACH = 0.24;
/** The most one arm pulls, in newtons. A fighter weighs about 30. */
export const ARM_FORCE = 62;

// Fighting
export const FULL_HEALTH: number = 100;
export const PUNCH_TICKS = 9;
export const PUNCH_COOLDOWN = 20;
export const PUNCH_DAMAGE = 13;
export const PUNCH_PUSH = 6.5;
/** A rival can be held for this long, less for each time they struggle. */
export const RIVAL_HOLD = 260;
export const STRUGGLE_STEP = 32;

export const MAX_SEATS = 4;
export const MAX_MEMBERS = 8;

// Rounds, in ticks
export const COUNTDOWN = 170;
export const DECIDED = 210;
export const FINISHED = 540;
