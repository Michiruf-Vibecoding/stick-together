// Runs the match: who takes part, which level comes, when a round starts and ends, and who gets the points.
import {
    command, dev, Events, noPlayer, on, Physics2D, simulate, Simulated, Vec2, View, type i32, type PlayerID, type Sender,
} from "@purrnet/cheetah";
import { fx } from "../view/fx.js";
import { Fighter, Item, Struck } from "./fighter.js";
import { Goals } from "./goals.js";
import { Items, Shot } from "./items.js";
import { Kit, Prop, SpawnPoint, Zone, ZoneKind } from "./kit.js";
import { LEVEL_COUNT, Levels } from "./levels/index.js";
import { Member } from "./member.js";
import { LevelPart } from "./part.js";
import { DRAW, GoalKind, NO_SIDE, Phase, Round, Teaming } from "./round.js";
import { COUNTDOWN, COUNTDOWN_SHORT, DECIDED, FINISHED, GRAVITY, MAX_MEMBERS, MAX_SEATS } from "./tuning.js";

/** What the match plays: a level's number, or one of these. */
export const PLAY_ALL = 0;
export const PLAY_VERSUS = -1;
export const PLAY_TOGETHER = -2;
export const PLAY_ARENAS = -3;

/** Somebody who wants a place. A new member can't be found until the tick after, so they come in one a tick. */
class Newcomer extends Simulated {
    player: PlayerID = noPlayer;
    seat: i32 = 0;
    dummy = false;
}

export class Director extends Simulated {
    /** Who chooses what is played: whoever has been here longest. */
    static leader: PlayerID = noPlayer;
    static playlist: i32 = PLAY_ARENAS;
    /** Points that win the match. */
    static target: i32 = 10;
    /** Ticks until the fighters are placed, once a level was built. */
    static placing: i32 = 0;
    static joined: i32 = 0;

    // ---- Who takes part

    @on(Events.Started) static start() {
        Physics2D.gravity = new Vec2(0, -GRAVITY);
        Director.spawn({});
        Director.open(0);
    }

    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        if (Director.leader === noPlayer) Director.leader = e.player;
        Newcomer.spawn({ player: e.player });
    }

    @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
        let next: PlayerID = noPlayer;
        for (const member of Member.findAll()) {
            if (member.dummy) continue;
            if (member.owner === e.player) member.destroy();
            else if (next === noPlayer) next = member.owner;
        }
        if (Director.leader === e.player) Director.leader = next;
        for (const newcomer of Newcomer.findAll()) {
            if (!newcomer.dummy && newcomer.player === e.player) newcomer.destroy();
        }
    }

    @simulate welcome() {
        for (const newcomer of Newcomer.findAll()) {
            Director.enter(newcomer.player, newcomer.seat, newcomer.dummy);
            newcomer.destroy();
            return;
        }
    }

    /** Gives somebody a place, if there's one left. */
    static enter(player: PlayerID, seat: i32, dummy: boolean) {
        let count: i32 = 0;
        let first: i32 = 0;
        const tints: i32[] = [];
        for (const member of Member.findAll()) {
            if (!dummy && !member.dummy && member.owner === player && member.seat === seat) return;
            count += 1;
            if (member.team === 0) first += 1;
            tints.push(member.tint);
        }
        if (count >= MAX_MEMBERS) return;
        let tint: i32 = 0;
        while (tints.includes(tint)) tint += 1;
        Director.joined += 1;
        // Somebody new plays at once where falling isn't the end. Elsewhere they watch until the next round
        const together = Round.teaming === Teaming.Together;
        Member.spawn({
            owner: player, seat, dummy, tint, team: first * 2 > count ? 1 : 0, side: together ? 0 : 100 + Director.joined,
            name: dummy ? `Bot ${tint + 1}` : `Player ${tint + 1}`, away: 100000,
        });
    }

    /** Another player at the sender's computer. */
    @command addSeat(seat: i32, sender?: Sender) {
        if (seat >= 0 && seat < MAX_SEATS) Newcomer.spawn({ player: sender!, seat });
    }

    @command removeSeat(seat: i32, sender?: Sender) {
        if (seat === 0) return;
        for (const member of Member.findAll()) {
            if (!member.dummy && member.owner === sender! && member.seat === seat) member.destroy();
        }
    }

    @command addDummy(sender?: Sender) {
        if (sender! === Director.leader) Newcomer.spawn({ dummy: true });
    }

    /** Whether the bots fight or stand still. */
    @command bots(fierce: boolean, sender?: Sender) {
        if (sender! === Director.leader) Round.fierce = fierce;
    }

    @command removeDummy(sender?: Sender) {
        if (sender! !== Director.leader) return;
        for (const member of Member.findAll()) {
            if (!member.dummy) continue;
            member.destroy();
            return;
        }
    }

    // ---- What is played

    @command begin(sender?: Sender) {
        if (sender! !== Director.leader || Round.phase !== Phase.Lobby) return;
        for (const member of Member.findAll()) member.score = 0;
        Round.number = 0;
        Director.next();
    }

    /** Leaves the round for the next level. */
    @command skip(sender?: Sender) {
        if (sender! === Director.leader && (Round.phase === Phase.Playing || Round.phase === Phase.Countdown)) Director.next();
    }

    @command backToLobby(sender?: Sender) {
        if (sender! === Director.leader && Round.phase !== Phase.Lobby) Director.open(0);
    }

    @command choose(playlist: i32, target: i32, sender?: Sender) {
        if (sender! !== Director.leader || playlist < PLAY_ARENAS || playlist >= LEVEL_COUNT) return;
        Director.playlist = playlist;
        Director.target = Math.min(20, Math.max(1, target));
    }

    static next() {
        if (Director.playlist > 0) {
            Director.open(Director.playlist);
            return;
        }
        const fitting: i32[] = [];
        for (let level: i32 = 1; level < LEVEL_COUNT; level++) {
            const together = Levels.info(level).teaming === Teaming.Together;
            if (Director.playlist === PLAY_ARENAS && Levels.info(level).goal !== GoalKind.Survive) continue;
            if (Director.playlist === PLAY_VERSUS && together) continue;
            if (Director.playlist === PLAY_TOGETHER && !together) continue;
            if (level !== Round.level) fitting.push(level);
        }
        if (fitting.length === 0) Director.open(Math.max(1, Round.level));
        else Director.open(fitting[Math.floor(Math.random() * fitting.length)]!);
    }

    /** Clears the level and builds another. */
    static open(level: i32) {
        for (const member of Member.findAll()) {
            if (member.fighter !== null) member.fighter.remove();
            member.fighter = null;
            member.progress = 0;
            member.away = 0;
            member.savedOrder = 0;
        }
        for (const shot of Shot.findAll()) shot.destroy();
        Goals.clear();
        LevelPart.clear();

        const info = Levels.info(level);
        Round.level = level;
        Round.goal = info.goal;
        Round.teaming = info.teaming;
        Round.respawn = info.respawn < 0 ? -1 : Math.round(info.respawn * 60);
        Round.need = Math.round(info.need * 60);
        Round.floor = info.floor;
        Round.winner = NO_SIDE;
        Round.phase = level === 0 ? Phase.Lobby : Phase.Countdown;
        Round.timer = level === 0 ? -1 : info.goal === GoalKind.Survive ? COUNTDOWN_SHORT : COUNTDOWN;
        if (level > 0) Round.number += 1;
        Director.takeSides();
        Levels.build(level);
        Goals.begin(info.goal);
        Director.placing = 2;
    }

    static takeSides() {
        let count: i32 = 0;
        let first: i32 = 0;
        for (const member of Member.findAll()) {
            if (member.team === 0) first += 1;
            count += 1;
        }
        const lopsided = count > 1 && (first === 0 || first === count);
        let index: i32 = 0;
        for (const member of Member.findAll()) {
            if (Round.teaming === Teaming.Teams) {
                if (lopsided) member.team = index % 2;
                member.side = member.team;
            } else {
                member.side = Round.teaming === Teaming.Together ? 0 : index;
            }
            index += 1;
        }
        if (Round.teaming === Teaming.Teams) Round.sides = Math.min(2, count);
        else Round.sides = Round.teaming === Teaming.Together ? 1 : count;
    }

    // ---- The course of a round

    @simulate static run() {
        if (Director.placing > 0) {
            Director.placing -= 1;
            if (Director.placing === 0) {
                for (const member of Member.findAll()) Director.place(member);
            }
            return;
        }
        if (Round.timer > 0) Round.timer -= 1;

        if (Round.phase === Phase.Countdown && Round.timer === 0) {
            Round.phase = Phase.Playing;
            const seconds = Levels.info(Round.level).seconds;
            Round.timer = seconds > 0 ? seconds * 60 : -1;
        } else if (Round.phase === Phase.Playing && Round.winner !== NO_SIDE) {
            Round.phase = Phase.Decided;
            Round.timer = DECIDED;
            for (const member of Member.findAll()) {
                if (member.side === Round.winner) member.score += 1;
            }
        } else if (Round.phase === Phase.Decided && Round.timer === 0) {
            let finished = false;
            for (const member of Member.findAll()) {
                if (member.score >= Director.target) finished = true;
            }
            if (finished) {
                Round.phase = Phase.Finished;
                Round.timer = FINISHED;
            } else if (Round.winner === DRAW && Round.teaming === Teaming.Together) {
                Director.open(Round.level); // Together, you try again
            } else {
                Director.next();
            }
        } else if (Round.phase === Phase.Finished && Round.timer === 0) {
            Director.open(0);
        }
        if (Director.placing === 0) Director.lookAfter();
    }

    /** Takes out who fell, and brings back who may come back. */
    static lookAfter() {
        for (const member of Member.findAll()) {
            const fighter = member.fighter;
            if (fighter !== null && fighter.thing !== null) {
                const at = fighter.thing.at;
                if (at.y < Round.floor) {
                    if (!fighter.out) {
                        const tint = fighter.tint;
                        View(() => fx.knockout(at.x, at.y + 2, tint));
                    }
                    fighter.remove();
                    member.fighter = null;
                } else if (!fighter.out) {
                    member.away = 0;
                    Director.save(member, at);
                    continue;
                }
            }
            member.away += 1;
            const open = Round.phase === Phase.Lobby || Round.phase === Phase.Playing;
            // Whoever joined in the middle of a round without a side of its own waits for the next
            const taking = Round.phase === Phase.Lobby || member.side < 100;
            if (Round.respawn >= 0 && open && taking && member.away > Round.respawn) Director.place(member);
        }
    }

    /** A checkpoint counts for the whole side. */
    static save(member: Member, at: Vec2) {
        for (const zone of Zone.findAll()) {
            if (zone.kind !== ZoneKind.Checkpoint || zone.order <= member.savedOrder || !zone.holds(at)) continue;
            const spot = zone.at;
            zone.taken = member.side;
            View(() => fx.checkpoint(spot.x, spot.y));
            for (const other of Member.findAll()) {
                if (other.side !== member.side || other.savedOrder >= zone.order) continue;
                other.savedOrder = zone.order;
                other.saved = spot;
            }
        }
    }

    /** Puts a new fighter where the member belongs. */
    static place(member: Member) {
        if (member.fighter !== null) member.fighter.remove();
        let at = member.saved.add(new Vec2((member.tint % 4) * 0.4 - 0.6, 0));
        if (member.savedOrder === 0) {
            const mine: Vec2[] = [];
            for (const start of SpawnPoint.findAll()) {
                if (start.side === NO_SIDE || start.side === member.side) mine.push(start.at);
            }
            let index: i32 = 0;
            for (const other of Member.findAll()) {
                if (other === member) break;
                if (Round.teaming !== Teaming.Teams || other.side === member.side) index += 1;
            }
            at = mine.length > 0 ? mine[index % mine.length]! : new Vec2(0, 3);
        }
        member.away = 0;
        member.fighter = Fighter.make(member.owner, member.seat, member.side, member.tint, member.dummy, at);
        const spot = at;
        View(() => fx.appear(spot.x, spot.y));
    }

    // ---- For trying things out: the ~ console of the dev server, and the tests

    @dev @command level(level: i32, _sender?: Sender) {
        Director.open(level);
    }

    @dev @command hurry(ticks: i32, _sender?: Sender) {
        Round.timer = ticks;
    }

    @dev @command teleport(tint: i32, x: number, y: number, sender?: Sender) {
        for (const member of Member.findAll()) {
            if (member.tint !== tint) continue;
            member.fighter = null;
            for (const fighter of Fighter.findAll()) {
                if (fighter.tint === tint) fighter.remove();
            }
            member.fighter = Fighter.make(member.owner, member.seat, member.side, member.tint, member.dummy, new Vec2(x, y));
        }
    }

    /** Takes every item away. */
    @dev @command tidy(_sender?: Sender) {
        for (const item of Item.findAll()) {
            if (item.holder !== null) item.holder.letGo();
            item.destroy();
        }
    }

    /** Knocks somebody down where they are. */
    @dev @command floor(tint: i32, _sender?: Sender) {
        for (const fighter of Fighter.findAll()) {
            if (fighter.tint === tint) fighter.send(Struck, { damage: 100 });
        }
    }

    /** Another ball, for Deliver. */
    @dev @command ball(x: number, y: number, _sender?: Sender) {
        for (const prop of Prop.findAll()) {
            if (prop.cargo) prop.destroy();
        }
        Kit.cargo(x, y);
    }

    @dev @command give(kind: i32, x: number, y: number, _sender?: Sender) {
        Items.make(kind, new Vec2(x, y));
    }
}
