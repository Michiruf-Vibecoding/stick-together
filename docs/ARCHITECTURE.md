# How it's built

Three.js draws, [PurrNet Cheetah](https://purrnet.dev) runs the match. The match is deterministic: its TypeScript is
compiled to WebAssembly and played by every machine from the same inputs, 60 ticks a second. Only inputs and commands
travel. Each machine predicts, and replays the last ticks when it guessed wrong.

So there are two halves, and the border between them matters most:

| | `src/sim`: the match | `src/view`, `src/main.ts`: the page |
|---|---|---|
| Decides | Everything that counts | Nothing |
| Runs | The same on every machine, and again after a wrong guess | Once a frame, here |
| May use | Cheetah, its physics and its random numbers | Everything a browser has |

The page reads the match, and changes it only through `Controls` (what the devices say) and `@command` methods (join, choose,
start). The match reaches the page only through `View(() => fx.…)`, for effects and sounds.

## The match

| File | |
|---|---|
| `tuning.ts` | The numbers behind the feel |
| `controls.ts` | One machine's input. PurrNet knows one player a machine, so it has four seats in it |
| `thing.ts` | What everything solid has: who touched it last, whether it can be held, what is pushing it |
| `fighter.ts` | The fighter: moving, punching, carrying, climbing, being hit, and the bots; `Item`, the base of what it uses |
| `items.ts` | Bat, bomb, and `Gun`, whose `kind` decides what it shoots and how hard it kicks; `Shot`, `Junk` |
| `kit.ts` | The parts levels are made of, and `Kit`, which builds them |
| `levels/` | The levels, and their list |
| `round.ts`, `goals.ts` | The state of the round, and who wins it |
| `member.ts`, `director.ts` | Who takes part; the leader, joining, rounds, points, coming back |

A fighter is one body held up by a spring where its legs would be. Everything it does is done there, at once: a punch is an
area in front of it, what it carries is steered to the end of its arms, climbing sets its speed. Only a rope is a real joint. Its
head, arms and legs are weights on springs in `view/stickman.ts`, limp while it tumbles, and don't exist in the match: they may differ from
one computer to the next, and never decide anything. The first version had hands with bodies of their own;
that made every move slow and clumsy.

A hit freezes both fighters for `FREEZE` ticks, then sends the one that was hit tumbling for `stun` ticks. The numbers that decide how
that feels are in `tuning.ts`. Bots are the last part of `fighter.ts`.

## Adding to it

**A level.** Copy one in `src/sim/levels`. `info()` gives the goal, teams, time and respawn; `build()` places parts with `Kit`:

`ground` `ice` `rubber` `danger` `ledge` `block` (any material, turned) · `lift` (moves, turns) · `rope` · `crate` · `cargo` ·
`saw` · `tile` (falls after a while) · `items` · `drops` (weapons from the sky) · `starts` · `checkpoint` · `zone` (exit, drop-off, hill) · `start`

Then add it to `levels/index.ts` (three places), and its colors to `THEMES` in `src/view/stage.ts`. Reach needs an exit zone, Deliver a
cargo and drop-offs, Hold a hill zone. Place eight starts, or four a team: more fighters than starts share them.

**An arena.** A method in `levels/arenas.ts`, its title, and `LEVEL_COUNT`. It has to fit on the still screen: 11 to each side, and from
-4 to 9 in height.

**A goal.** A class in `goals.ts` with `judge()` (each tick; calls `Round.decide(side)`) and `ahead()` (who wins when time runs out),
its `GoalKind`, a line in `Goals.begin`, and its words in `view/words.ts`.

**An item.** A class in `items.ts` that extends `Item`, its `defineEntity`, a line in `Items.make`, and a model in `view/models.ts`.

## Traps

- What is spawned in a tick can't be found by `findAll` until the next. That is why joiners queue (`Newcomer`).
- On the page, a reference to an entity made of several parts gives only one of the parts. Match by `family` or `tint` instead.
- The match can't have tables of data at the top of a file, only plain constants. Use a method.
- `git clean` or a fresh checkout has no `src/game`. `npm run dev` or `npm run build` writes it, and `tsc` needs it.

- `src/game` is shared: the release test and `npm run build` overwrite what a running dev server uses. Restart it afterwards.

## Tests

`tests/` plays the real page in headless Chromium: fighters, level parts, goals, a whole match, the menu, devices, two machines over
a local relay with a bad line, and the released build in a folder without special headers. Every match also runs with
`?desync`, which plays each tick twice and reports a difference. `window.state()`, `hold()` and `director()` are there for
the console on the dev server too.
