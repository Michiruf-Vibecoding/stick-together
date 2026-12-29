# Stick Together: what we are building

*Working title. This page describes the game in plain words. How it is built is in
[ARCHITECTURE.md](ARCHITECTURE.md).*

## In one sentence

Floppy stickmen fight with absurd weapons that kick back harder than they should, in tiny arenas that change every few
seconds, and depending on the round
they either need each other or need to get rid of each other. **Weapons only knock you down. To get rid of somebody, you have to
grab them and throw them off.**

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

First of all it is a fast brawl with weapons. Every move happens the moment the button is pressed.

- **Run and jump.** Quick, with good control in the air. A short press is a small jump. Walls can be jumped off.
- **Aim** with the mouse or a stick.
- **Pick up weapons** by walking into them. They keep falling from the sky.
- **Shoot.** Every gun kicks back: a shotgun throws you across the arena, and a minigun pointed down lifts you. An empty gun is
  thrown at somebody.
- **Block** for a moment. Bullets fly back to where you point, and a blocked punch makes the puncher tumble.
- **Punch**, or use what you hold: one button. No hit knocks out. Hits wear down somebody's balance, which comes
  back after a moment without any. Without balance they fall and lie there for almost two seconds, stars over their head.
- **Grab, then throw:** one button. The first press takes an item, a crate, a friend, or a rival who lies there, the next one throws. Whoever
  holds a weapon drops it for that. A rival who stands can't be grabbed, and somebody thrown into others knocks them down. A friend who is thrown lands on their feet: that's how you get them over a gap.
- **Climb.** Holding the same button at a wall, a rope or under a ledge holds on, and moving climbs.
- **Struggle free.** Being held is never forever: tapping jump gets you up sooner and loosens the grip. After getting up, hits only push for a moment.

## The weapons

Bat, pistol, shotgun, rocket launcher, minigun, a gun that shoots crates, a bomb, and a black hole that pulls everybody in before it
goes off.

## What a round is

1. The level appears, everyone is placed, and there is a short countdown.
2. Everyone plays towards the round's goal.
3. The round is decided. It is always clear who won, or whether the group made it.
4. Points are given and the next level comes up. After enough points the match has a winner, and everyone returns to the
   lobby.

A round of last one standing takes seconds, not minutes, and the next arena is always another one: elevators, trampolines, a
windmill, a floor that falls away, ice under a saw, a pile of crates, two rooftops.

The lobby is a playground itself: while waiting, players can already run around and fight, and the controls are written where you
need them.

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
- **Alone:** bots that fight back, or stand still to practice on.

## Look and feel

- **Flat 2D**: no light, no shadows, no perspective.
- Simple and readable: thick, brightly coloured stick figures against calm, flat scenery. You always know which one is
  you.
- One screen for everybody. An arena fits on it and stands still; in larger levels the camera follows the players.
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
