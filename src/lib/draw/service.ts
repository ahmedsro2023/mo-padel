import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import {
  defaultOptions, groupLetter, groupTables, judge, makeDraw, schedule, settle,
  type DrawFormat, type DrawOptions, type MatchState, type ResultInput, type Slot,
} from "@/lib/engine/draw";
import type { MatchFormat } from "@/lib/engine/scoring";

const R = alias(s.players, "r");
const L = alias(s.players, "l");

export function parseOptions(raw: unknown, teams: number, format: DrawFormat, matchFormat: MatchFormat): DrawOptions {
  const d = defaultOptions(teams, format, matchFormat);
  const r = (raw ?? {}) as Partial<DrawOptions>;
  const formats: DrawFormat[] = ["league", "knockout", "groups_knockout"];
  return {
    format: formats.includes(r.format as DrawFormat) ? r.format! : d.format,
    groups: Number.isInteger(r.groups) && r.groups! >= 1 && r.groups! <= 16 ? r.groups! : d.groups,
    qualify: r.qualify === 1 || r.qualify === 2 ? r.qualify : d.qualify,
    fillBest: typeof r.fillBest === "boolean" ? r.fillBest : d.fillBest,
    playoff: typeof r.playoff === "boolean" ? r.playoff : d.playoff,
    slotMinutes: Number.isInteger(r.slotMinutes) && r.slotMinutes! >= 10 && r.slotMinutes! <= 240 ? r.slotMinutes! : d.slotMinutes,
  };
}

/** Teams in the draw, results and tables, in one read. */
export async function loadDraw(db: DB, tournamentId: string) {
  const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  if (!t) return null;
  const [teamRows, groupRows, matchRows] = await Promise.all([
    db.select({ id: s.teams.id, seed: s.teams.seed, r: R.name, l: L.name, rr: R.rating, lr: L.rating }).from(s.teams)
      .innerJoin(R, eq(R.id, s.teams.rightPlayerId)).innerJoin(L, eq(L.id, s.teams.leftPlayerId))
      .where(and(eq(s.teams.tournamentId, tournamentId), eq(s.teams.status, "in"))),
    db.select().from(s.groups).where(eq(s.groups.tournamentId, tournamentId)).orderBy(asc(s.groups.name)),
    db.select().from(s.matches).where(eq(s.matches.tournamentId, tournamentId)),
  ]);
  const teams = teamRows.map(x => ({ id: x.id, name: `${x.r} / ${x.l}`, rating: Math.round((x.rr + x.lr) * 10) / 10, seed: x.seed }))
    .sort((a, b) => (a.seed ?? 999) - (b.seed ?? 999) || b.rating - a.rating);
  const groupIndex = new Map(groupRows.map((g, i) => [g.id, i]));
  const matches = matchRows.map(m => ({
    id: m.id, stage: m.stage, round: m.round, group: m.groupId ? groupIndex.get(m.groupId) ?? null : null,
    teamA: m.teamA, teamB: m.teamB, sourceA: m.sourceA, sourceB: m.sourceB,
    next: m.nextMatchId ? { id: m.nextMatchId, slot: m.nextSlot ?? "a" } : null,
    sets: m.sets, winner: m.winnerTeamId, resultType: m.resultType, court: m.court, at: m.scheduledAt, version: m.version,
  })).sort((a, b) => a.round - b.round || +(a.at ?? 0) - +(b.at ?? 0) || (a.court ?? "").localeCompare(b.court ?? ""));
  const groups = groupRows.map(g => g.teamIds);
  const options = parseOptions(t.drawConfig, teams.length, t.format, t.matchFormat);
  return {
    t, teams, groups, groupNames: groupRows.map(g => g.name), matches, options,
    tables: groups.length ? groupTables(groups, matches as MatchState[]) : [],
    started: matches.some(m => m.winner),
  };
}
export type DrawData = NonNullable<Awaited<ReturnType<typeof loadDraw>>>;

/** Make (or remake) the draw from the teams in seed order. Not once a result is in. */
export async function makeDrawDb(db: DB, tournamentId: string, order: string[], raw: Partial<DrawOptions>, courtNames: string[]):
  Promise<{ ok: true } | { ok: false; error: "started" | "teams" }> {
  const d = await loadDraw(db, tournamentId);
  if (!d) return { ok: false, error: "teams" };
  if (d.started) return { ok: false, error: "started" };
  const known = new Set(d.teams.map(x => x.id));
  const seeds = [...order.filter(id => known.has(id)), ...d.teams.map(x => x.id).filter(id => !order.includes(id))];
  if (seeds.length < 2) return { ok: false, error: "teams" };
  const o = parseOptions(raw, seeds.length, raw.format ?? d.t.format, d.t.matchFormat);
  const plan = makeDraw(seeds, o);
  const courts = courtNames.map(c => c.trim().slice(0, 20)).filter(Boolean).slice(0, 16);
  const courtList = courts.length ? courts : d.t.courts.length ? d.t.courts : ["1", "2"];

  const ids = new Map(plan.matches.map(m => [m.key, crypto.randomUUID()]));
  const groupIds = plan.groups.map(() => crypto.randomUUID());
  const feeders = new Map<string, string[]>();
  for (const m of plan.matches) if (m.next) feeders.set(m.next.key, [...(feeders.get(m.next.key) ?? []), ids.get(m.key)!]);
  const slots: Slot[] = plan.matches.map(m => ({ id: ids.get(m.key)!, round: m.round, teams: [m.teamA, m.teamB], feeders: feeders.get(m.key) ?? [] }));
  const times = schedule(slots, courtList.length, d.t.startsAt, o.slotMinutes);

  await db.transaction(async tx => {
    await tx.delete(s.invites).where(and(eq(s.invites.tournamentId, tournamentId), isNotNull(s.invites.matchId)));
    await tx.delete(s.matches).where(eq(s.matches.tournamentId, tournamentId));
    await tx.delete(s.groups).where(eq(s.groups.tournamentId, tournamentId));
    for (const [i, id] of seeds.entries()) await tx.update(s.teams).set({ seed: i + 1 }).where(eq(s.teams.id, id));
    if (plan.groups.length) {
      await tx.insert(s.groups).values(plan.groups.map((members, i) => ({
        id: groupIds[i]!, tournamentId, name: o.format === "league" ? "League" : groupLetter(i), teamIds: members,
      })));
    }
    if (plan.matches.length) {
      await tx.insert(s.matches).values(plan.matches.map(m => {
        const when = times.get(ids.get(m.key)!)!;
        return {
          id: ids.get(m.key)!, tournamentId, stage: m.stage, round: m.round,
          groupId: m.group != null ? groupIds[m.group] ?? null : null,
          teamA: m.teamA, teamB: m.teamB, sourceA: m.sourceA, sourceB: m.sourceB,
          nextMatchId: m.next ? ids.get(m.next.key)! : null, nextSlot: m.next?.slot ?? null,
          court: courtList[when.court] ?? String(when.court + 1), scheduledAt: when.at,
        };
      }));
    }
    await tx.update(s.tournaments).set({ drawConfig: { ...o }, format: o.format, drawPublishedAt: null, champion: null })
      .where(eq(s.tournaments.id, tournamentId));
  });
  return { ok: true };
}

export async function publishDraw(db: DB, tournamentId: string) {
  await db.update(s.tournaments).set({ drawPublishedAt: new Date(), status: "running" }).where(eq(s.tournaments.id, tournamentId));
}

export type ResultError = "invalid" | "teams" | "changed" | "not_found" | "affects";

/**
 * Save or correct a result. Winners move on in the bracket; finished groups fill the knockout.
 * If the change would wipe later results, nothing is saved unless `force` (the organizer confirmed).
 */
export async function saveResult(db: DB, tournamentId: string, matchId: string, input: ResultInput, version: number, force: boolean):
  Promise<{ ok: true; cleared: number } | { ok: false; error: ResultError; count?: number }> {
  return db.transaction(async tx => {
    const q = tx as unknown as DB;
    await q.execute(sql`select id from ${s.tournaments} where id = ${tournamentId} for update`);
    const d = await loadDraw(q, tournamentId);
    const m = d?.matches.find(x => x.id === matchId);
    if (!d || !m) return { ok: false as const, error: "not_found" as const };
    if (m.version !== version) return { ok: false as const, error: "changed" as const };
    if (!m.teamA || !m.teamB) return { ok: false as const, error: "teams" as const };
    const j = judge(d.t.matchFormat, input);
    if (!j.ok) return { ok: false as const, error: "invalid" as const };

    const before = new Map(d.matches.map(x => [x.id, { a: x.teamA, b: x.teamB, w: x.winner }]));
    m.sets = j.sets;
    m.winner = j.side === "a" ? m.teamA : m.teamB;
    m.resultType = input.type;
    const states = d.matches as unknown as MatchState[];
    const { changed, cleared } = settle(d.groups, states);
    const lost = cleared.filter(id => id !== m.id);
    if (lost.length && !force) return { ok: false as const, error: "affects" as const, count: lost.length };

    for (const x of d.matches) {
      if (x.id !== m.id && !changed.has(x.id)) continue;
      const was = before.get(x.id)!;
      const result = x.winner ? { sets: x.sets, winnerTeamId: x.winner, resultType: x.resultType } : { sets: null, winnerTeamId: null, resultType: null };
      if (x.id !== m.id && was.a === x.teamA && was.b === x.teamB && was.w === x.winner) continue;
      await q.update(s.matches).set({ teamA: x.teamA, teamB: x.teamB, ...result, version: sql`${s.matches.version} + 1` })
        .where(eq(s.matches.id, x.id));
    }

    // champion once the final is decided
    const final = d.matches.find(x => x.stage === "final");
    const winnerName = final?.winner ? d.teams.find(x => x.id === final.winner)?.name ?? null : null;
    const pool = d.matches.filter(x => x.stage === "league" || x.stage === "group");
    const leagueOnly = !final && pool.length > 0 && pool.every(x => x.winner) && d.options.format === "league";
    const champion = winnerName ?? (leagueOnly ? d.teams.find(x => x.id === groupTables(d.groups, states)[0]?.[0]?.team)?.name ?? null : null);
    await q.update(s.tournaments).set(champion ? { champion, status: "closed" } : { champion: null, status: "running" })
      .where(eq(s.tournaments.id, tournamentId));
    return { ok: true as const, cleared: lost.length };
  });
}

/** Tournaments with a published draw, for links. */
export async function publishedDraws(db: DB, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db.select({ id: s.tournaments.id }).from(s.tournaments)
    .where(and(inArray(s.tournaments.id, ids), isNotNull(s.tournaments.drawPublishedAt)));
  return new Set(rows.map(r => r.id));
}
