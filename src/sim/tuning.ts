// Numbers that shape how the game feels. Plain literals only: both the match and the page read them.
// Distances are meters, times are ticks (60 a second) unless a name says otherwise.

// Collision layers
export const L_WORLD = 1;
export const L_LEDGE = 2;
export const L_PROP = 4;
export const L_TORSO = 8;
export const L_ITEM = 32;
export const L_ROPE = 64;

/** What a fighter can carry: props, torsos and items. */
export const HOLDABLE = 44;
/** What a standing fighter stands on: world, ledges, props and torsos. */
export const STANDABLE = 15;
/** What a punch, a bat or a blast reaches: props, torsos and items. */
export const STRIKABLE = 44;
/** What a flying item bumps into: world, ledges, props, torsos and items. */
export const ITEM_MEETS = 47;

export const GRAVITY = 25;

// Body
export const TORSO_MASS = 0.85;
/** From the middle of the torso to the ground while standing. */
export const RIDE_HEIGHT = 1;
export const SHOULDER_Y = 0.24;
export const HEAD_Y = 0.62;
export const HEAD_RADIUS = 0.21;
export const ARM_LENGTH = 1.05;

// Moving: speeds in meters a second, accelerations in what they add each tick
export const RUN_SPEED = 8.8;
export const GROUND_ACCEL = 1.7;
export const AIR_ACCEL = 0.85;
export const JUMP_SPEED = 12.6;
export const COYOTE = 6;
export const JUMP_BUFFER = 7;
export const WALL_REACH = 0.5;
export const WALL_SLIDE = 3;
export const WALL_JUMP_X = 8.5;
export const WALL_JUMP_Y = 11.8;
export const CLIMB_SPEED = 5;
/** From the middle of the torso to what it hangs from. */
export const HANG = 1.15;

// Fighting
/** What hits wear down. At 0 a fighter is knocked down: nobody is knocked out by a hit. */
export const FULL_POISE: number = 100;
/** How long somebody lies there, and how much sooner they are up for each press. */
export const DOWN_TICKS = 110;
export const WAKE_STEP = 5;
/** Ticks after getting up in which hits only push. */
export const STEADY_TICKS = 45;
/** Ticks without a hit until poise comes back, and how much of it each tick. */
export const CALM_TICKS = 50;
export const POISE_BACK = 0.8;
export const PUNCH_TICKS = 9;
export const PUNCH_COOLDOWN = 16;
export const PUNCH_REACH = 1;
export const PUNCH_DAMAGE = 50;
export const PUNCH_PUSH = 5.5;
export const PUNCH_STUN = 6;
/** Ticks both stand still when a hit lands. */
export const FREEZE = 4;
/** How long somebody can block at a stretch. It comes back while they don't. */
export const BLOCK_TICKS = 50;
/** Hits below this don't stop anybody in the air. */
export const HEAVY = 34;

// Carrying and throwing
export const GRAB_REACH = 1.35;
/** An item this near is picked up by itself. */
export const PICK_REACH = 0.95;
export const HAND_REACH = 0.62;
export const CARRY_REACH = 0.95;
export const THROW_SPEED = 18;
/** How fast a rival is thrown, and for how long they can't do anything about it. */
export const HURL_SPEED = 22;
export const HURL_TICKS = 50;
/** A rival can be held for this long, less for each time they struggle. */
export const RIVAL_HOLD = 170;
export const STRUGGLE_STEP = 40;

export const MAX_SEATS = 4;
export const MAX_MEMBERS = 8;

// Rounds, in ticks
export const COUNTDOWN = 170;
/** Before a round of last one standing, which is short itself. */
export const COUNTDOWN_SHORT = 75;
export const DECIDED = 110;
export const FINISHED = 540;
