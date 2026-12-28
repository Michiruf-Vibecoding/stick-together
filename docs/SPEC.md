# Stick Together: what we are building

*Working title. This page describes the game in plain words. How it is built is in
[ARCHITECTURE.md](ARCHITECTURE.md).*

## In one sentence

Wobbly stickmen with two strong, sticky hands scramble around small physics playgrounds, and depending on the round
they either need each other or need to get rid of each other.

## Where it sits

| | Stick Fight | Heave Ho | Stick Together |
|---|---|---|---|
| Short, chaotic rounds on one screen | yes | partly | **yes** |
| Fight with fists and found items | yes | no | **yes** |
| Hands that grab the world and other players | no | yes | **yes** |
| What you play for | last one standing | reach the goal together | **set by each level** |

The idea that makes it its own game: **the same moves serve both sides.** The hand that saves a friend from the abyss is
the hand that throws a rival into it. We don't have a "fighting mode" and a "climbing mode" with different controls.
Only the goal of the round changes.

## What a player can do

- **Run and jump.** Quick and a little wobbly.
- **Aim** with the mouse or a stick. The arms reach where you aim.
- **Grab with either hand.** Each hand has its own button and holds on for as long as the button is held. Hands hold
  walls, ledges, loose things, moving platforms and other players.
- **Climb and swing.** Holding on to something, the arms pull the body. Hand over hand gets you up a wall, and a swing
  and a well-timed release gets you over a gap.
- **Make a chain.** Players can hold on to each other and dangle, swing and lift one another.
- **Throw.** Let go while swinging something, or somebody, and off it goes.
- **Punch.** Hits push and hurt. Enough of them knock a player out: they go limp and can be carried or thrown.
- **Use what you hold.** A held bat swings, a blaster shoots, a bomb gets lit.
- **Struggle free.** Being held is never forever: wriggling and hitting loosens the grip.

## What a round is

1. The level appears, everyone is placed, and there is a short countdown.
2. Everyone plays towards the round's goal.
3. The round is decided. It is always clear who won, or whether the group made it.
4. Points are given and the next level comes up. After enough points the match has a winner, and everyone returns to the
   lobby.

The lobby is a playground itself: while waiting, players can already run around and throw each other.

## Goals are building blocks

We deliberately do **not** decide yet what the game is "about". A level chooses one **goal** and one way to **team up**,
and any goal works with any teaming.

| Goal | The round is won by |
|---|---|
| **Survive** | the last side with somebody standing |
| **Reach** | the first side with everybody in the exit |
| **Deliver** | the first side to bring the cargo to its drop-off |
| **Hold** | the first side to spend enough time in the marked zone |

| Teaming | Meaning |
|---|---|
| **Everyone for themselves** | each player is a side |
| **Teams** | two sides |
| **Together** | everyone is one side, against the level and the clock |

For example, *Reach* played *Together* is a Heave Ho level. *Survive* played *Everyone for themselves* is a Stick Fight
level. *Deliver* in *Teams* is a kind of rugby. Trying these out is how we find out what the game wants to be.

A round can also have a time limit, and can bring players back after they fall, or not.

## Playing with others

- **1 to 8 players** in a match, each online or sharing a computer.
- **Online:** one player opens a room and sends a code or a link. No account, no install.
- **On one computer:** up to four players share a screen, with keyboard and mouse, and gamepads. A shared computer can
  also join an online room.
- Someone who joins mid-round watches until the next one, or joins right away when the group plays together.
- The match goes on when a player leaves, whoever they are.
- **Alone:** a practice dummy makes it possible to try everything without a second person.

## Look and feel

- Simple and readable: thick, brightly coloured stick figures against calm, flat scenery. You always know which one is
  you.
- One screen for everybody. The camera moves and zooms to keep all players in view.
- Physical and funny before precise. Losing should make people laugh.
- Effects and sounds underline hits, grabs, falls and wins.

## What a level can contain

Solid ground, slippery and bouncy surfaces, platforms to jump up through, moving and rotating platforms, swinging
ropes, loose crates, hazards that knock out on touch, checkpoints, and places where items appear.

## What is in this first version

**In:** everything above as a working system, plus a handful of plain test levels: enough to show every goal, every
teaming and every level part at work.

**Not yet:** the real levels, a decision on the main goal, progression or unlocks, character customisation, music,
playing with strangers (matchmaking), phones, and a level editor.

## How we know it works

- Two people on different computers can meet by code, play a full match and see the same thing happen.
- A new level can be added by describing it, without touching the game's rules.
- A new goal can be added without touching how stickmen move.
- Movement answers immediately, also over the internet.
