import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import {
  liveStandings, parseConfig, planRound, validScore, type LiveConfig, type LiveMatch, type LivePlayer,
} from "@/lib/engine/social";

/** Everything the live screens need, in one read. */
export async function loadLive(db: DB, tournamentId: string) {
  const [t] = await db.select({ cfg: s.tournaments.liveConfig, courts: s.tournaments.courts }).from(s.tournaments)
    .where(eq(s.tournaments.id, tournamentId));
  if (!t) return null;
  const config = parseConfig(t.cfg ?? (t.courts.length ? { courts: t.courts } : null));
  const [players, rows] = await Promise.all([
    db.select().from(s.livePlayers).where(eq(s.livePlayers.tournamentId, tournamentId)).orderBy(asc(s.livePlayers.name)),
    db.select().from(s.liveMatches).where(eq(s.liveMatches.tournamentId, tournamentId)).orderBy(desc(s.liveMatches.round), asc(s.liveMatches.court)),
  ]);
  const matches = rows.map(r => ({
    id: r.id, version: r.version, round: r.round, court: r.court,
    a: [r.a1, r.a2] as [string, string], b: [r.b1, r.b2] as [string, string], scoreA: r.scoreA, scoreB: r.scoreB,
  }));
  const all: LivePlayer[] = players.map(p => ({ id: p.id, name: p.name, rating: p.rating }));
  // a planned night has every round saved up front: the current one is the first with a score missing
  const planned = matches[0]?.round ?? 0;
  const open = matches.filter(m => m.scoreA == null || m.scoreB == null).map(m => m.round);
  const round = open.length ? Math.min(...open) : planned;
  const current = matches.filter(m => m.round === round);
  const inRound = new Set(current.flatMap(m => [...m.a, ...m.b]));
  return {
    config, players, matches, round, planned, current,
    resting: round ? players.filter(p => p.checkedIn && p.active && !inRound.has(p.id)) : [],
    standings: liveStandings(all, matches, config.format).filter(r => r.played > 0),
    configured: !!t.cfg,
  };
}
export type LiveData = NonNullable<Awaited<ReturnType<typeof loadLive>>>;

export async function saveConfig(db: DB, tournamentId: string, cfg: LiveConfig) {
  await db.update(s.tournaments).set({ liveConfig: { ...parseConfig(cfg) } }).where(eq(s.tournaments.id, tournamentId));
}

/** Add everyone signed up (approved) who isn't on the list yet. */
export async function syncSignedUp(db: DB, tournamentId: string) {
  const rows = await db.selectDistinct({ id: s.players.id, name: s.players.name, rating: s.players.rating }).from(s.entries)
    .innerJoin(s.players, eq(s.players.id, s.entries.playerId))
    .where(and(eq(s.entries.tournamentId, tournamentId), eq(s.entries.status, "approved")));
  if (rows.length) {
    await db.insert(s.livePlayers).values(rows.map(r => ({ tournamentId, playerId: r.id, name: r.name, rating: r.rating })))
      .onConflictDoNothing();
  }
}

export async function addWalkIn(db: DB, tournamentId: string, name: string, rating: number) {
  const n = name.trim().slice(0, 40);
  if (n.length < 2 || !(rating >= 0 && rating <= 7)) return { ok: false as const };
  await db.insert(s.livePlayers).values({ tournamentId, name: n, rating: Math.round(rating * 10) / 10, checkedIn: true });
  return { ok: true as const };
}

export async function setPlayer(db: DB, tournamentId: string, id: string, flags: { checkedIn?: boolean; active?: boolean }) {
  await db.update(s.livePlayers).set(flags).where(and(eq(s.livePlayers.id, id), eq(s.livePlayers.tournamentId, tournamentId)));
}

export async function checkInAll(db: DB, tournamentId: string) {
  await db.update(s.livePlayers).set({ checkedIn: true }).where(and(eq(s.livePlayers.tournamentId, tournamentId), eq(s.livePlayers.active, true)));
}

export type RoundError = "unfinished" | "too_few" | "busy";

/** Make the next round from the players checked in. The last round must be finished first. */
export async function startRound(db: DB, tournamentId: string): Promise<{ ok: true; round: number } | { ok: false; error: RoundError }> {
  try {
    return await db.transaction(async tx => {
      const q = tx as unknown as DB;
      // one round at a time per event, even if two phones tap at once
      await q.execute(sql`select id from ${s.tournaments} where id = ${tournamentId} for update`);
      const live = await loadLive(q, tournamentId);
      if (!live) return { ok: false as const, error: "busy" as const };
      if (live.current.some(m => m.scoreA == null || m.scoreB == null)) return { ok: false as const, error: "unfinished" as const };
      const here = live.players.filter(p => p.checkedIn && p.active).map(p => ({ id: p.id, name: p.name, rating: p.rating }));
      const past: LiveMatch[] = live.matches;
      const plan = planRound(live.config, here, past);
      if (!plan.matches.length) return { ok: false as const, error: "too_few" as const };
      await q.insert(s.liveMatches).values(plan.matches.map(m => ({
        tournamentId, round: plan.round, court: m.court, a1: m.a[0], a2: m.a[1], b1: m.b[0], b2: m.b[1],
      })));
      return { ok: true as const, round: plan.round };
    });
  } catch {
    return { ok: false, error: "busy" };
  }
}

/** Take back the last round if no score has been entered in it yet. */
export async function undoRound(db: DB, tournamentId: string) {
  const [last] = await db.select({ r: sql<number>`max(${s.liveMatches.round})` }).from(s.liveMatches).where(eq(s.liveMatches.tournamentId, tournamentId));
  if (!last?.r) return { ok: false as const };
  const scored = await db.select({ id: s.liveMatches.id }).from(s.liveMatches)
    .where(and(eq(s.liveMatches.tournamentId, tournamentId), eq(s.liveMatches.round, last.r), sql`${s.liveMatches.scoreA} is not null`));
  if (scored.length) return { ok: false as const };
  await db.delete(s.liveMatches).where(and(eq(s.liveMatches.tournamentId, tournamentId), eq(s.liveMatches.round, last.r), isNull(s.liveMatches.scoreA)));
  return { ok: true as const };
}

export type ScoreError = "invalid" | "changed" | "not_found";

/** Save (or correct) a score. `version` must match what the phone saw, so two people can't overwrite each other. */
export async function saveScore(db: DB, tournamentId: string, matchId: string, a: number, b: number, version: number):
  Promise<{ ok: true } | { ok: false; error: ScoreError }> {
  const live = await loadLive(db, tournamentId);
  if (!live) return { ok: false, error: "not_found" };
  if (!validScore(live.config, a, b)) return { ok: false, error: "invalid" };
  const r = await db.update(s.liveMatches).set({ scoreA: a, scoreB: b, version: sql`${s.liveMatches.version} + 1` })
    .where(and(eq(s.liveMatches.id, matchId), eq(s.liveMatches.tournamentId, tournamentId), eq(s.liveMatches.version, version)))
    .returning({ id: s.liveMatches.id });
  return r.length ? { ok: true } : { ok: false, error: "changed" };
}

/** Is anything live to show the public? */
export async function hasLive(db: DB, tournamentIds: string[]) {
  if (!tournamentIds.length) return new Set<string>();
  const rows = await db.selectDistinct({ id: s.liveMatches.tournamentId }).from(s.liveMatches).where(inArray(s.liveMatches.tournamentId, tournamentIds));
  return new Set(rows.map(r => r.id));
}
