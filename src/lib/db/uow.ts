import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { createStore, type Store } from "@/lib/apply/store";
import type { MatchStore, OpenMatch } from "@/lib/matches/service";
import { getDb, type DB } from "./client";
import * as R from "./rows";
import * as s from "./schema";

/**
 * Unit of work: load the rows a rule needs into a Store, run the pure (tested) service on it,
 * then write back only what changed — all in one transaction, with the tournament (or match)
 * row locked so two people applying at once cannot both take the last place.
 */

type Snap = Record<"players" | "registrations" | "entries" | "teams" | "invites", Map<string, string>>;

const snap = (st: Store): Snap => ({
  players: new Map([...st.players].map(([k, v]) => [k, JSON.stringify(v)])),
  registrations: new Map([...st.registrations].map(([k, v]) => [k, JSON.stringify(v)])),
  entries: new Map([...st.entries].map(([k, v]) => [k, JSON.stringify(v)])),
  teams: new Map([...st.teams].map(([k, v]) => [k, JSON.stringify(v)])),
  invites: new Map([...st.invites].map(([k, v]) => [k, JSON.stringify(v)])),
});

const changed = <T>(m: Map<string, T>, before: Map<string, string>) =>
  [...m].filter(([k, v]) => before.get(k) !== JSON.stringify(v)).map(([, v]) => v);

async function loadPlayers(q: DB, st: Store, ids: string[], phones: string[] = []) {
  const want = ids.filter(id => id && !st.players.has(id));
  if (!want.length && !phones.length) return;
  const conds = [];
  if (want.length) conds.push(inArray(s.players.id, want));
  if (phones.length) conds.push(inArray(s.players.phone, phones));
  const rows = await q.select().from(s.players).where(conds.length === 1 ? conds[0] : or(...conds));
  for (const r of rows) st.players.set(r.id, R.toPlayer(r));
}

/** Everything one tournament's apply rules can read or change. */
async function loadTournament(q: DB, tournamentId: string, lock: boolean, playerIds: string[], phones: string[]) {
  const base = q.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  const [t] = lock ? await base.for("update") : await base;
  const st = createStore({ tournaments: t ? [R.toApplyTournament(t)] : [] });
  if (!t) return st;
  const [regs, ents, tms, invs] = await Promise.all([
    q.select().from(s.registrations).where(eq(s.registrations.tournamentId, tournamentId)).orderBy(asc(s.registrations.createdAt)),
    q.select().from(s.entries).where(eq(s.entries.tournamentId, tournamentId)).orderBy(asc(s.entries.createdAt)),
    q.select().from(s.teams).where(eq(s.teams.tournamentId, tournamentId)).orderBy(asc(s.teams.createdAt)),
    q.select().from(s.invites).where(and(eq(s.invites.tournamentId, tournamentId), eq(s.invites.kind, "partner"))),
  ]);
  for (const r of regs) st.registrations.set(r.id, R.toRegistration(r));
  for (const r of ents) st.entries.set(r.id, R.toEntry(r));
  for (const r of tms) st.teams.set(r.id, R.toTeam(r));
  for (const r of invs) st.invites.set(r.token, R.toInvite(r));
  await loadPlayers(q, st, [
    ...ents.map(e => e.playerId), ...tms.flatMap(x => [x.rightPlayerId, x.leftPlayerId]), ...invs.map(i => i.createdBy), ...playerIds,
  ], phones);
  return st;
}

/** Write what the service changed. Rows are small; one statement each keeps it simple. */
export async function persist(q: DB, st: Store, before: Snap | null) {
  const b = before ?? { players: new Map(), registrations: new Map(), entries: new Map(), teams: new Map(), invites: new Map() };
  for (const p of changed(st.players, b.players)) {
    const row = R.fromPlayer(p);
    await q.insert(s.players).values(row).onConflictDoUpdate({ target: s.players.id, set: row });
  }
  for (const r of changed(st.registrations, b.registrations)) {
    const row = R.fromRegistration(r);
    await q.insert(s.registrations).values(row).onConflictDoUpdate({ target: s.registrations.id, set: row });
  }
  for (const e of changed(st.entries, b.entries)) {
    const row = R.fromEntry(e);
    await q.insert(s.entries).values(row).onConflictDoUpdate({ target: s.entries.id, set: row });
  }
  const goneTeams = [...b.teams.keys()].filter(k => !st.teams.has(k));
  if (goneTeams.length) await q.delete(s.teams).where(inArray(s.teams.id, goneTeams));
  for (const t of changed(st.teams, b.teams)) {
    const row = R.fromTeam(t);
    await q.insert(s.teams).values(row).onConflictDoUpdate({ target: s.teams.id, set: row });
  }
  for (const i of changed(st.invites, b.invites)) {
    const row = R.fromInvite(i);
    await q.insert(s.invites).values(row).onConflictDoUpdate({ target: s.invites.id, set: row });
  }
  if (st.activity.length) {
    await q.insert(s.activityLog).values(st.activity.map(a => ({
      id: a.id, tournamentId: a.tournamentId, actorType: a.actorType, actorId: a.actorId, action: a.action, payload: a.payload, createdAt: a.createdAt,
    })));
  }
}

export interface Scope { players?: string[]; phones?: string[] }

/** Run an apply rule that changes data. Returns null if the tournament doesn't exist. */
export async function writeTournament<T>(tournamentId: string, scope: Scope, fn: (st: Store) => T, db?: DB): Promise<T | null> {
  const d = db ?? (await getDb());
  return d.transaction(async tx => {
    const q = tx as unknown as DB;
    const st = await loadTournament(q, tournamentId, true, scope.players ?? [], scope.phones ?? []);
    if (!st.tournaments.size) return null;
    const before = snap(st);
    const result = fn(st);
    await persist(q, st, before);
    return result;
  });
}

/** Read-only view of a tournament's applications. */
export async function readTournament<T>(tournamentId: string, scope: Scope, fn: (st: Store) => T, db?: DB): Promise<T | null> {
  const d = db ?? (await getDb());
  const st = await loadTournament(d, tournamentId, false, scope.players ?? [], scope.phones ?? []);
  return st.tournaments.size ? fn(st) : null;
}

/** Player-only changes (sign-up, profile). */
export async function writePlayers<T>(scope: Scope, fn: (st: Store) => T, db?: DB): Promise<T> {
  const d = db ?? (await getDb());
  return d.transaction(async tx => {
    const q = tx as unknown as DB;
    const st = createStore();
    await loadPlayers(q, st, scope.players ?? [], scope.phones ?? []);
    const before = snap(st);
    const result = fn(st);
    await persist(q, st, before);
    return result;
  });
}

/* ---------- open matches ---------- */

async function matchStore(q: DB, rows: (typeof s.openMatches.$inferSelect)[], playerIds: string[]): Promise<MatchStore> {
  const st = createStore();
  const matches = new Map(rows.map(r => [r.id, R.toMatch(r)]));
  const ids = [...matches.values()].flatMap(m => [m.createdBy, ...Object.values(m.seats).flatMap(x => (x.kind === "player" ? [x.player.id] : x.kind === "hold" ? [x.byId] : []))]);
  await loadPlayers(q, st, [...ids, ...playerIds]);
  return { players: st.players, id: randomUUID, now: () => new Date(), matches };
}

/** Change one match (locked), or create one when matchId is null. */
export async function writeMatch<T>(matchId: string | null, playerIds: string[], fn: (ms: MatchStore) => T, db?: DB): Promise<T> {
  const d = db ?? (await getDb());
  return d.transaction(async tx => {
    const q = tx as unknown as DB;
    const rows = matchId ? await q.select().from(s.openMatches).where(eq(s.openMatches.id, matchId)).for("update") : [];
    const ms = await matchStore(q, rows, playerIds);
    const before = new Map([...ms.matches].map(([k, v]) => [k, JSON.stringify(v)]));
    const result = fn(ms);
    for (const m of ms.matches.values()) {
      if (before.get(m.id) === JSON.stringify(m)) continue;
      const row = R.fromMatch(m);
      await q.insert(s.openMatches).values(row).onConflictDoUpdate({ target: s.openMatches.id, set: { seats: row.seats, status: row.status } });
    }
    return result;
  });
}

/** Read matches with their players' names and ratings. */
export async function readMatches(where: ReturnType<typeof sql> | undefined, playerIds: string[] = [], db?: DB): Promise<MatchStore> {
  const d = db ?? (await getDb());
  const rows = await d.select().from(s.openMatches).where(where);
  return matchStore(d, rows, playerIds);
}

/** The match holding a seat for this token. */
export async function matchIdForHold(token: string, db?: DB): Promise<string | null> {
  const d = db ?? (await getDb());
  const [r] = await d.select({ id: s.openMatches.id }).from(s.openMatches)
    .where(sql`jsonb_path_exists(${s.openMatches.seats}, '$.* ? (@.token == $t)', jsonb_build_object('t', ${token}::text))`);
  return r?.id ?? null;
}

export type { OpenMatch };
