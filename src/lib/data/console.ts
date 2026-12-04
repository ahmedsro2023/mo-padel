import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { periodRange } from "@/lib/engine/rankings";
import { stageOf } from "./dashboard";
import { filled, type TournamentView } from "./types";

/** Whose events the console shows (null = every organizer, for the admin) and whether examples count. */
export interface Scope { organizerId: string | null; examples: boolean }

const OFFSET = 4 * 3600_000;
const WEEK = 7 * 86_400_000;

/** Monday 00:00 Dubai of the week `d` is in. */
function weekStart(d: Date) {
  const local = new Date(d.getTime() + OFFSET);
  const back = (local.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - back) - OFFSET);
}

/** Waiting requests across the scope, for the menu badge. */
export async function pendingTotal(db: DB, organizerId: string | null) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(s.entries)
    .innerJoin(s.tournaments, eq(s.tournaments.id, s.entries.tournamentId))
    .where(and(eq(s.entries.status, "pending"), organizerId ? eq(s.tournaments.organizerId, organizerId) : undefined));
  return r?.n ?? 0;
}

export interface Overview {
  kpi: {
    players: number; newPlayers: number; signups: number; signupsLast: number; pending: number;
    active: number; matches: number; fill: number | null; events: number;
  };
  weeks: { start: Date; n: number }[];
  levels: { from: number; n: number }[];
  mix: { social: number; competition: number; league: number };
  status: { upcoming: number; live: number; drafts: number; past: number };
  latest: { id: string; player: string; playerId: string; event: string; eventId: string; status: string; at: Date }[];
}

export async function overview(db: DB, tours: TournamentView[], now = new Date()): Promise<Overview> {
  const ids = tours.map(t => t.id);
  const month = periodRange("month", now);
  const last = periodRange("lastMonth", now);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const inScope = ids.length ? ids : none;
  const [entries, live, decided, scored, latest] = await Promise.all([
    db.select({ p: s.entries.playerId, t: s.entries.tournamentId, status: s.entries.status, at: s.entries.createdAt }).from(s.entries)
      .where(inArray(s.entries.tournamentId, inScope)),
    db.select({ p: s.livePlayers.playerId, at: s.livePlayers.createdAt }).from(s.livePlayers)
      .where(and(inArray(s.livePlayers.tournamentId, inScope), isNotNull(s.livePlayers.playerId))),
    db.select({ t: s.matches.tournamentId, n: sql<number>`count(*)::int` }).from(s.matches)
      .where(and(inArray(s.matches.tournamentId, inScope), isNotNull(s.matches.winnerTeamId))).groupBy(s.matches.tournamentId),
    db.select({ t: s.liveMatches.tournamentId, n: sql<number>`count(*)::int` }).from(s.liveMatches)
      .where(and(inArray(s.liveMatches.tournamentId, inScope), isNotNull(s.liveMatches.scoreA))).groupBy(s.liveMatches.tournamentId),
    db.select({ id: s.entries.id, player: s.players.name, playerId: s.players.id, event: s.tournaments.name, eventId: s.tournaments.id, status: s.entries.status, at: s.entries.createdAt })
      .from(s.entries).innerJoin(s.players, eq(s.players.id, s.entries.playerId)).innerJoin(s.tournaments, eq(s.tournaments.id, s.entries.tournamentId))
      .where(inArray(s.entries.tournamentId, inScope)).orderBy(desc(s.entries.createdAt)).limit(8),
  ]);

  // participants: signed up (not declined or withdrawn) or played on a live day with an account
  const first = new Map<string, number>();
  const seen = (p: string | null, at: Date) => { if (p) first.set(p, Math.min(first.get(p) ?? Infinity, at.getTime())); };
  for (const e of entries) if (e.status === "pending" || e.status === "approved") seen(e.p, e.at);
  for (const l of live) seen(l.p, l.at);
  const inMonth = (d: number, r: { from: Date | null; to: Date | null }) => d >= r.from!.getTime() && d < r.to!.getTime();

  const ratings = first.size
    ? await db.select({ r: s.players.rating }).from(s.players).where(inArray(s.players.id, [...first.keys()]))
    : [];
  const levels = Array.from({ length: 12 }, (_, i) => ({ from: 1 + i * 0.5, n: 0 }));
  for (const { r } of ratings) levels[Math.min(11, Math.max(0, Math.floor((r - 1) / 0.5)))]!.n++;

  const thisWeek = weekStart(now).getTime();
  const weeks = Array.from({ length: 12 }, (_, i) => ({ start: new Date(thisWeek - (11 - i) * WEEK), n: 0 }));
  for (const e of entries) {
    const i = 11 - Math.floor((thisWeek - weekStart(e.at).getTime()) / WEEK);
    if (i >= 0 && i < 12) weeks[i]!.n++;
  }

  const played = new Map<string, number>();
  for (const r of [...decided, ...scored]) played.set(r.t, (played.get(r.t) ?? 0) + r.n);
  const status = { upcoming: 0, live: 0, drafts: 0, past: 0 };
  const mix = { social: 0, competition: 0, league: 0 };
  let matches = 0, taken = 0, cap = 0;
  for (const t of tours) {
    const st = stageOf(t, now);
    status[st]++;
    if (t.playType === "social") mix.social++; else if (t.format === "league") mix.league++; else mix.competition++;
    if (inMonth(t.startsAt.getTime(), month)) matches += played.get(t.id) ?? 0;
    if (st === "upcoming" || st === "live") { const f = filled(t); taken += f.n; cap += f.c; }
  }

  return {
    kpi: {
      players: first.size,
      newPlayers: [...first.values()].filter(d => inMonth(d, month)).length,
      signups: entries.filter(e => inMonth(e.at.getTime(), month)).length,
      signupsLast: entries.filter(e => inMonth(e.at.getTime(), last)).length,
      pending: entries.filter(e => e.status === "pending").length,
      active: status.upcoming + status.live, matches, fill: cap ? taken / cap : null, events: tours.length,
    },
    weeks, levels, mix, status, latest,
  };
}
