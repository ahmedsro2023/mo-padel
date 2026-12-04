import { and, asc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { podium } from "@/lib/engine/rankings";
import { loadLive } from "@/lib/live/service";
import { drawStates } from "./rankings";

type Tour = typeof s.tournaments.$inferSelect;
const R = alias(s.players, "r");
const L = alias(s.players, "l");

export interface EventReport {
  social: boolean;
  entries: Record<"pending" | "approved" | "rejected" | "withdrawn", number>;
  players: number; walkIns: number; attended: number | null; teams: number; waitlist: number;
  matches: { total: number; played: number; walkovers: number };
  /** played court-minutes / available court-minutes (competition), or used court slots / court slots (social) */
  utilization: number | null;
  /** social: matches per player who came, and rests */
  playRest: { min: number; max: number; avg: number; rounds: number } | null;
  /** players here who had played an earlier event */
  repeat: number;
  podium: { first: string | null; second: string | null; third: string[] };
  top: { name: string; points: number; played: number }[];
}

/** Everyone who took part in each tournament: signed-up accounts and live-day accounts. */
async function peopleOf(db: DB, ids: string[]) {
  if (!ids.length) return new Map<string, Set<string>>();
  const [ent, live] = await Promise.all([
    db.select({ t: s.entries.tournamentId, p: s.entries.playerId }).from(s.entries)
      .where(and(inArray(s.entries.tournamentId, ids), eq(s.entries.status, "approved"))),
    db.select({ t: s.livePlayers.tournamentId, p: s.livePlayers.playerId }).from(s.livePlayers)
      .where(and(inArray(s.livePlayers.tournamentId, ids), sql`${s.livePlayers.playerId} is not null`)),
  ]);
  const out = new Map<string, Set<string>>();
  for (const r of [...ent, ...live]) {
    if (!r.p) continue;
    const x = out.get(r.t) ?? new Set<string>();
    x.add(r.p);
    out.set(r.t, x);
  }
  return out;
}

export async function eventReport(db: DB, t: Tour): Promise<EventReport> {
  const social = t.playType === "social";
  const [entryRows, teamRows, earlier] = await Promise.all([
    db.select({ status: s.entries.status, n: sql<number>`count(*)::int` }).from(s.entries)
      .where(eq(s.entries.tournamentId, t.id)).groupBy(s.entries.status),
    db.select({ id: s.teams.id, status: s.teams.status, r: R.name, l: L.name }).from(s.teams)
      .innerJoin(R, eq(R.id, s.teams.rightPlayerId)).innerJoin(L, eq(L.id, s.teams.leftPlayerId))
      .where(eq(s.teams.tournamentId, t.id)),
    db.select({ id: s.tournaments.id }).from(s.tournaments)
      .where(and(lt(s.tournaments.startsAt, t.startsAt), eq(s.tournaments.example, false), ne(s.tournaments.status, "draft"))),
  ]);
  const entries = { pending: 0, approved: 0, rejected: 0, withdrawn: 0 };
  for (const r of entryRows) entries[r.status] = r.n;
  const people = (await peopleOf(db, [t.id])).get(t.id) ?? new Set<string>();
  const before = await peopleOf(db, earlier.map(x => x.id));
  const seen = new Set([...before.values()].flatMap(x => [...x]));
  const repeat = [...people].filter(p => seen.has(p)).length;
  const teamName = new Map(teamRows.map(x => [x.id, `${x.r} / ${x.l}`]));
  const base = {
    social, entries, players: people.size, repeat,
    teams: teamRows.filter(x => x.status === "in").length, waitlist: teamRows.filter(x => x.status === "waitlist").length,
  };

  if (social) {
    const live = await loadLive(db, t.id);
    const ms = live?.matches ?? [];
    const scored = ms.filter(m => m.scoreA != null && m.scoreB != null);
    const came = (live?.players ?? []).filter(p => p.checkedIn);
    const rounds = live?.round ?? 0;
    const courts = live?.config.courts.length ?? 0;
    const count = new Map<string, number>();
    for (const m of ms) for (const p of [...m.a, ...m.b]) count.set(p, (count.get(p) ?? 0) + 1);
    const per = came.map(p => count.get(p.id) ?? 0);
    return {
      ...base, walkIns: (live?.players ?? []).filter(p => !p.playerId).length, attended: came.length,
      matches: { total: ms.length, played: scored.length, walkovers: 0 },
      utilization: rounds && courts ? ms.length / (rounds * courts) : null,
      playRest: per.length && rounds ? { min: Math.min(...per), max: Math.max(...per), avg: per.reduce((a, b) => a + b, 0) / per.length, rounds } : null,
      podium: { first: null, second: null, third: [] },
      top: (live?.standings ?? []).slice(0, 3).map(r => ({ name: r.name, points: r.pointsFor, played: r.played })),
    };
  }

  const d = (await drawStates(db, [t.id])).get(t.id) ?? { groups: [], matches: [] };
  const rows = await db.select({ court: s.matches.court, at: s.matches.scheduledAt }).from(s.matches)
    .where(eq(s.matches.tournamentId, t.id)).orderBy(asc(s.matches.scheduledAt));
  const played = d.matches.filter(m => m.winner);
  const slot = Number((t.drawConfig as { slotMinutes?: number } | null)?.slotMinutes) || 45;
  const courts = new Set(rows.map(r => r.court).filter(Boolean)).size || t.courts.length;
  const last = rows.at(-1)?.at;
  const end = t.endsAt ?? (last ? new Date(last.getTime() + slot * 60_000) : null);
  const window = end ? (end.getTime() - t.startsAt.getTime()) / 60_000 : 0;
  const p = podium(d.groups, d.matches);
  const nm = (id: string | null) => (id ? teamName.get(id) ?? null : null);
  return {
    ...base, walkIns: 0, attended: null,
    matches: { total: d.matches.length, played: played.length, walkovers: played.filter(m => m.resultType === "walkover").length },
    utilization: courts && window > 0 && played.length ? Math.min(1, (played.filter(m => m.resultType !== "walkover").length * slot) / (courts * window)) : null,
    playRest: null,
    podium: { first: nm(p.first), second: nm(p.second), third: p.third.map(nm).filter((x): x is string => !!x) },
    top: [],
  };
}

/** Attendance list for a CSV: who signed up, their team, and whether they came. */
export async function attendance(db: DB, t: Tour) {
  if (t.playType === "social") {
    const live = await loadLive(db, t.id);
    if (live && live.players.length) {
      return live.players.map(p => ({ name: p.name, level: p.rating, team: "", status: p.playerId ? "signed up" : "walk-in", came: p.checkedIn }));
    }
  }
  const rows = await db.select({ name: s.players.name, rating: s.players.rating, status: s.entries.status, team: s.teams.id, ts: s.teams.status })
    .from(s.entries).innerJoin(s.players, eq(s.players.id, s.entries.playerId))
    .leftJoin(s.teams, and(eq(s.teams.tournamentId, s.entries.tournamentId), sql`(${s.teams.rightPlayerId} = ${s.entries.playerId} or ${s.teams.leftPlayerId} = ${s.entries.playerId})`))
    .where(and(eq(s.entries.tournamentId, t.id), inArray(s.entries.status, ["pending", "approved"])))
    .orderBy(asc(s.players.name));
  const teamNo = new Map<string, number>();
  for (const r of rows) if (r.team && !teamNo.has(r.team)) teamNo.set(r.team, teamNo.size + 1);
  return rows.map(r => ({
    name: r.name, level: r.rating, team: r.team ? `#${teamNo.get(r.team)}${r.ts === "waitlist" ? " (waitlist)" : ""}` : "",
    status: r.status, came: null as boolean | null,
  }));
}

/** An organizer's events, month by month: events, entries, unique and returning players, matches. */
export async function portfolio(db: DB, organizerId: string | null) {
  const where = [eq(s.tournaments.example, false), ne(s.tournaments.status, "draft")];
  if (organizerId) where.push(eq(s.tournaments.organizerId, organizerId));
  const tours = await db.select({ id: s.tournaments.id, startsAt: s.tournaments.startsAt, social: s.tournaments.playType })
    .from(s.tournaments).where(and(...where)).orderBy(asc(s.tournaments.startsAt));
  const ids = tours.map(x => x.id);
  const [people, tm, lm] = await Promise.all([
    peopleOf(db, ids),
    ids.length ? db.select({ t: s.matches.tournamentId, n: sql<number>`count(*)::int` }).from(s.matches)
      .where(and(inArray(s.matches.tournamentId, ids), sql`${s.matches.winnerTeamId} is not null`)).groupBy(s.matches.tournamentId) : [],
    ids.length ? db.select({ t: s.liveMatches.tournamentId, n: sql<number>`count(*)::int` }).from(s.liveMatches)
      .where(and(inArray(s.liveMatches.tournamentId, ids), sql`${s.liveMatches.scoreA} is not null`)).groupBy(s.liveMatches.tournamentId) : [],
  ]);
  const played = new Map([...tm, ...lm].map(x => [x.t, x.n]));
  const months = new Map<string, { month: string; events: number; entries: number; players: Set<string>; returning: Set<string>; matches: number }>();
  const ever = new Set<string>();
  const all = new Set<string>();
  const back = new Set<string>();
  for (const x of tours) {
    const key = new Date(x.startsAt.getTime() + 4 * 3600_000).toISOString().slice(0, 7);
    const m = months.get(key) ?? { month: key, events: 0, entries: 0, players: new Set(), returning: new Set(), matches: 0 };
    const ps = people.get(x.id) ?? new Set<string>();
    m.events++;
    m.entries += ps.size;
    m.matches += played.get(x.id) ?? 0;
    for (const p of ps) {
      if (ever.has(p)) { m.returning.add(p); back.add(p); }
      m.players.add(p);
      all.add(p);
    }
    for (const p of ps) ever.add(p);
    months.set(key, m);
  }
  return {
    events: tours.length, players: all.size, returning: back.size,
    entries: [...months.values()].reduce((a, m) => a + m.entries, 0),
    matches: [...played.values()].reduce((a, n) => a + n, 0),
    months: [...months.values()].reverse().map(m => ({ month: m.month, events: m.events, entries: m.entries, players: m.players.size, returning: m.returning.size, matches: m.matches })),
  };
}
