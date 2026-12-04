import { and, asc, eq, gte, inArray, isNotNull, lt, ne, type SQL } from "drizzle-orm";
import { DELETED_NAME } from "@/lib/admin/manage";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import type { MatchState } from "@/lib/engine/draw";
import { rankPlayers, socialEvents, tournamentEvents, type RankEvent } from "@/lib/engine/rankings";

/** Draw matches and groups of some tournaments, shaped for the engine. */
export async function drawStates(db: DB, ids: string[]) {
  if (!ids.length) return new Map<string, { groups: string[][]; matches: (MatchState & { resultType: string | null })[] }>();
  const [groupRows, matchRows] = await Promise.all([
    db.select().from(s.groups).where(inArray(s.groups.tournamentId, ids)).orderBy(asc(s.groups.name)),
    db.select().from(s.matches).where(inArray(s.matches.tournamentId, ids)),
  ]);
  const out = new Map<string, { groups: string[][]; matches: (MatchState & { resultType: string | null })[] }>();
  const index = new Map<string, number>();
  for (const g of groupRows) {
    const x = out.get(g.tournamentId) ?? { groups: [], matches: [] };
    index.set(g.id, x.groups.length);
    x.groups.push(g.teamIds);
    out.set(g.tournamentId, x);
  }
  for (const m of matchRows) {
    const x = out.get(m.tournamentId) ?? { groups: [], matches: [] };
    x.matches.push({
      id: m.id, stage: m.stage, round: m.round, group: m.groupId ? index.get(m.groupId) ?? null : null,
      teamA: m.teamA, teamB: m.teamB, sourceA: m.sourceA, sourceB: m.sourceB,
      next: m.nextMatchId ? { id: m.nextMatchId, slot: m.nextSlot ?? "a" } : null,
      sets: m.sets, winner: m.winnerTeamId, resultType: m.resultType,
    });
    out.set(m.tournamentId, x);
  }
  return out;
}

/** Ranking events from every real event that started in [from, to). */
export async function rankingEvents(db: DB, from: Date | null, to: Date | null, only?: string[]): Promise<RankEvent[]> {
  const where: SQL[] = [eq(s.tournaments.example, false), ne(s.tournaments.status, "draft")];
  if (from) where.push(gte(s.tournaments.startsAt, from));
  if (to) where.push(lt(s.tournaments.startsAt, to));
  if (only) where.push(inArray(s.tournaments.id, only.length ? only : ["00000000-0000-0000-0000-000000000000"]));
  const tours = await db.select({ id: s.tournaments.id, playType: s.tournaments.playType }).from(s.tournaments).where(and(...where));
  const comp = tours.filter(t => t.playType !== "social").map(t => t.id);
  const social = tours.filter(t => t.playType === "social").map(t => t.id);
  const [draws, teamRows, liveRows, livePeople] = await Promise.all([
    drawStates(db, comp),
    comp.length ? db.select({ id: s.teams.id, r: s.teams.rightPlayerId, l: s.teams.leftPlayerId }).from(s.teams).where(inArray(s.teams.tournamentId, comp)) : [],
    social.length ? db.select().from(s.liveMatches).where(and(inArray(s.liveMatches.tournamentId, social), isNotNull(s.liveMatches.scoreA))) : [],
    social.length ? db.select({ id: s.livePlayers.id, player: s.livePlayers.playerId }).from(s.livePlayers).where(inArray(s.livePlayers.tournamentId, social)) : [],
  ]);
  const teamPlayers = new Map(teamRows.map(t => [t.id, [t.r, t.l]]));
  const account = new Map(livePeople.map(p => [p.id, p.player]));
  const events: RankEvent[] = [];
  for (const [tid, d] of draws) events.push(...tournamentEvents(tid, d.groups, d.matches, teamPlayers));
  const byTour = new Map<string, typeof liveRows>();
  for (const m of liveRows) byTour.set(m.tournamentId, [...(byTour.get(m.tournamentId) ?? []), m]);
  for (const [tid, ms] of byTour) {
    events.push(...socialEvents(tid, ms.map(m => ({
      a: [account.get(m.a1) ?? null, account.get(m.a2) ?? null], b: [account.get(m.b1) ?? null, account.get(m.b2) ?? null],
      scoreA: m.scoreA, scoreB: m.scoreB,
    }))));
  }
  return events;
}

export interface RankedPlayer {
  id: string; name: string; rating: number; photoUrl: string | null;
  rank: number; points: number; played: number; wins: number; events: number; titles: number;
}

/** The ranking for a period, with names and photos. Deleted players are left out. */
export async function rankings(db: DB, from: Date | null, to: Date | null, limit = 100): Promise<RankedPlayer[]> {
  const rows = rankPlayers(await rankingEvents(db, from, to));
  const ids = rows.map(r => r.player);
  if (!ids.length) return [];
  const people = await db.select({ id: s.players.id, name: s.players.name, rating: s.players.rating, photoId: s.players.photoId })
    .from(s.players).where(inArray(s.players.id, ids));
  const who = new Map(people.filter(p => p.name !== DELETED_NAME).map(p => [p.id, p]));
  return rows.filter(r => who.has(r.player)).slice(0, limit).map(r => {
    const p = who.get(r.player)!;
    return {
      id: p.id, name: p.name, rating: p.rating, photoUrl: p.photoId ? `/api/player-photo/${p.photoId}` : null,
      rank: r.rank, points: r.points, played: r.played, wins: r.wins, events: r.events, titles: r.titles,
    };
  });
}
