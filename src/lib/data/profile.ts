import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { periodRange } from "@/lib/engine/rankings";
import { rankings } from "./rankings";

/** What a profile shows. Public pages use `publicProfile` and never get the phone or email. */
export interface ProfileCard {
  id: string; name: string; rating: number; side: "right" | "left" | "both"; photoUrl: string | null; since: Date;
}
export interface ProfileStats { tournaments: number; matches: number; wins: number; decided: number; hours: number }
export interface Game {
  kind: "open" | "tournament"; at: Date; title: string; href: string | null; result: "won" | "lost" | "upcoming" | null;
}

/** A pickup game is booked for about 90 minutes; a tournament match with a result for about 30. */
export const OPEN_MATCH_MIN = 90;
export const TOURNAMENT_MATCH_MIN = 30;

export async function profileCard(id: string): Promise<ProfileCard | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [p] = await db.select().from(s.players).where(eq(s.players.id, id));
  if (!p || !p.claimedAt) return null;
  return { id: p.id, name: p.name, rating: p.rating, side: p.side, photoUrl: p.photoId ? `/api/player-photo/${p.photoId}` : null, since: p.claimedAt };
}

/** Open matches the player has a seat in (not examples, not cancelled). */
const inSeats = (playerId: string) =>
  sql`jsonb_path_exists(${s.openMatches.seats}, '$.* ? (@.kind == "player" && @.player.id == $id)', jsonb_build_object('id', ${playerId}::text))`;

export async function profileStats(playerId: string, now = new Date()): Promise<ProfileStats & { games: Game[] }> {
  const db = await getDb();
  const [tours, open, teamRows] = await Promise.all([
    db.selectDistinct({ id: s.entries.tournamentId }).from(s.entries)
      .innerJoin(s.tournaments, eq(s.tournaments.id, s.entries.tournamentId))
      .where(and(eq(s.entries.playerId, playerId), inArray(s.entries.status, ["pending", "approved"]), eq(s.tournaments.example, false))),
    db.select({ code: s.openMatches.code, venue: s.openMatches.venue, startsAt: s.openMatches.startsAt }).from(s.openMatches)
      .where(and(inSeats(playerId), eq(s.openMatches.example, false), ne(s.openMatches.status, "cancelled")))
      .orderBy(desc(s.openMatches.startsAt)).limit(50),
    db.select({ id: s.teams.id }).from(s.teams).where(or(eq(s.teams.rightPlayerId, playerId), eq(s.teams.leftPlayerId, playerId))),
  ]);
  const teamIds = teamRows.map(r => r.id);
  const tMatches = teamIds.length
    ? await db.select({ m: s.matches, name: s.tournaments.name, slug: s.tournaments.slug }).from(s.matches)
      .innerJoin(s.tournaments, eq(s.tournaments.id, s.matches.tournamentId))
      .where(and(or(inArray(s.matches.teamA, teamIds), inArray(s.matches.teamB, teamIds)), eq(s.tournaments.example, false)))
    : [];

  const playedOpen = open.filter(m => m.startsAt < now);
  const decided = tMatches.filter(x => x.m.resultType && x.m.winnerTeamId);
  const wins = decided.filter(x => teamIds.includes(x.m.winnerTeamId!)).length;
  const minutes = playedOpen.length * OPEN_MATCH_MIN + decided.length * TOURNAMENT_MATCH_MIN;

  const games: Game[] = [
    ...open.map(m => ({
      kind: "open" as const, at: m.startsAt, title: m.venue, href: `/m/${m.code}`, result: m.startsAt > now ? "upcoming" as const : null,
    })),
    ...tMatches.map(x => ({
      kind: "tournament" as const, at: x.m.scheduledAt ?? new Date(0), title: x.name, href: `/t/${x.slug}`,
      result: x.m.winnerTeamId ? (teamIds.includes(x.m.winnerTeamId) ? "won" as const : "lost" as const) : "upcoming" as const,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 12);

  return {
    tournaments: tours.length, matches: playedOpen.length + decided.length, wins, decided: decided.length, hours: Math.round(minutes / 6) / 10, games,
  };
}

/** Private details for the owner's edit page. */
export async function privateDetails(playerId: string) {
  const db = await getDb();
  const [p] = await db.select({ phone: s.players.phone, email: s.players.email }).from(s.players).where(eq(s.players.id, playerId));
  return { phone: p?.phone ?? "", email: p?.email ?? "" };
}

export interface RankSpot { rank: number; points: number; titles: number; of: number }

/** Where the player stands this month and all time (null when they have no ranked results). */
export async function profileRank(playerId: string, now = new Date()): Promise<{ month: RankSpot | null; all: RankSpot | null }> {
  const db = await getDb();
  const m = periodRange("month", now);
  const [month, all] = await Promise.all([rankings(db, m.from, m.to, 10_000), rankings(db, null, null, 10_000)]);
  const spot = (rows: typeof month) => {
    const r = rows.find(x => x.id === playerId);
    return r ? { rank: r.rank, points: r.points, titles: r.titles, of: rows.length } : null;
  };
  return { month: spot(month), all: spot(all) };
}
