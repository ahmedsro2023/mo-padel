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

export interface Progress { played: number; total: number }

/** Matches played out of matches scheduled, per event: draw matches and live-day matches together. */
export async function matchProgress(db: DB, ids: string[]): Promise<Map<string, Progress>> {
  const out = new Map<string, Progress>();
  if (!ids.length) return out;
  const [draw, live] = await Promise.all([
    db.select({ t: s.matches.tournamentId, total: sql<number>`count(*)::int`, played: sql<number>`count(${s.matches.winnerTeamId})::int` })
      .from(s.matches).where(inArray(s.matches.tournamentId, ids)).groupBy(s.matches.tournamentId),
    db.select({ t: s.liveMatches.tournamentId, total: sql<number>`count(*)::int`, played: sql<number>`count(${s.liveMatches.scoreA})::int` })
      .from(s.liveMatches).where(inArray(s.liveMatches.tournamentId, ids)).groupBy(s.liveMatches.tournamentId),
  ]);
  for (const r of [...draw, ...live]) {
    const p = out.get(r.t) ?? { played: 0, total: 0 };
    out.set(r.t, { played: p.played + r.played, total: p.total + r.total });
  }
  return out;
}

export interface Activity {
  events: number; completed: number; played: number; scheduled: number; players: number; perPlayer: number;
  top: { key: string; id: string | null; name: string; rating: number; played: number; wins: number }[];
  formats: { key: string; n: number }[];
}

/** The operating view: events run, matches played, who plays most and which formats are used. */
export async function activity(db: DB, tours: TournamentView[], now = new Date()): Promise<Activity> {
  const ids = tours.map(t => t.id);
  const progress = await matchProgress(db, ids);
  let played = 0, scheduled = 0;
  for (const p of progress.values()) { played += p.played; scheduled += p.total; }
  const inScope = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
  const [live, draw, cfgs] = await Promise.all([
    db.select({ a1: s.liveMatches.a1, a2: s.liveMatches.a2, b1: s.liveMatches.b1, b2: s.liveMatches.b2, sa: s.liveMatches.scoreA, sb: s.liveMatches.scoreB })
      .from(s.liveMatches).where(and(inArray(s.liveMatches.tournamentId, inScope), isNotNull(s.liveMatches.scoreA))),
    db.select({ a: s.matches.teamA, b: s.matches.teamB, w: s.matches.winnerTeamId }).from(s.matches)
      .where(and(inArray(s.matches.tournamentId, inScope), isNotNull(s.matches.winnerTeamId))),
    db.select({ id: s.tournaments.id, cfg: s.tournaments.liveConfig }).from(s.tournaments).where(inArray(s.tournaments.id, inScope)),
  ]);
  const lpIds = [...new Set(live.flatMap(m => [m.a1, m.a2, m.b1, m.b2]))];
  const teamIds = [...new Set(draw.flatMap(m => [m.a, m.b]).filter((x): x is string => !!x))];
  const [lps, tms] = await Promise.all([
    lpIds.length ? db.select({ id: s.livePlayers.id, pid: s.livePlayers.playerId, name: s.livePlayers.name, rating: s.livePlayers.rating }).from(s.livePlayers).where(inArray(s.livePlayers.id, lpIds)) : [],
    teamIds.length ? db.select({ id: s.teams.id, r: s.teams.rightPlayerId, l: s.teams.leftPlayerId }).from(s.teams).where(inArray(s.teams.id, teamIds)) : [],
  ]);
  const pids = [...new Set(tms.flatMap(x => [x.r, x.l]))];
  const ppl = pids.length ? await db.select({ id: s.players.id, name: s.players.name, rating: s.players.rating }).from(s.players).where(inArray(s.players.id, pids)) : [];
  const person = new Map(ppl.map(p => [p.id, p]));
  const lp = new Map(lps.map(p => [p.id, p]));
  const tm = new Map(tms.map(x => [x.id, x]));
  const rows = new Map<string, Activity["top"][number]>();
  const credit = (key: string, id: string | null, name: string, rating: number, won: boolean) => {
    const r = rows.get(key) ?? { key, id, name, rating, played: 0, wins: 0 };
    r.played++;
    if (won) r.wins++;
    rows.set(key, r);
  };
  for (const m of live) {
    for (const [side, won] of [[[m.a1, m.a2], m.sa! > m.sb!], [[m.b1, m.b2], m.sb! > m.sa!]] as const) {
      for (const x of side) { const p = lp.get(x); if (p) credit(p.pid ?? `lp:${p.name.toLowerCase()}`, p.pid, p.name, p.rating, won); }
    }
  }
  for (const m of draw) {
    for (const team of [m.a, m.b]) {
      const x = team ? tm.get(team) : undefined;
      if (!x) continue;
      for (const pid of [x.r, x.l]) { const p = person.get(pid); if (p) credit(pid, pid, p.name, p.rating, m.w === team); }
    }
  }
  const all = [...rows.values()];
  const appearances = all.reduce((n, r) => n + r.played, 0);
  const cfg = new Map(cfgs.map(c => [c.id, c.cfg]));
  const formats = new Map<string, number>();
  for (const x of tours) {
    const f = x.playType === "social" ? String((cfg.get(x.id) as { format?: string } | null)?.format ?? "americano") : x.format;
    formats.set(f, (formats.get(f) ?? 0) + 1);
  }
  return {
    events: tours.length,
    completed: tours.filter(x => stageOf(x, now) === "past").length,
    played, scheduled,
    players: all.length,
    perPlayer: all.length ? Math.round((appearances / all.length) * 10) / 10 : 0,
    top: all.sort((a, b) => b.played - a.played || b.wins - a.wins || a.name.localeCompare(b.name)).slice(0, 5),
    formats: [...formats].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n),
  };
}
