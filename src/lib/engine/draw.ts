import { bracketOrder, roundRobin, snakeGroups } from "./schedule";
import { matchOutcome, type MatchFormat, type SetScore } from "./scoring";
import { standings, type PlayedMatch, type StandingRow } from "./standings";

/**
 * Tournament draws: groups then knockout, straight knockout, or a league with semi-finals.
 * Pure functions. Matches are linked: a knockout slot is filled either by the winner of an
 * earlier match (`next`) or from a source ("1A" = winner of group A, "3#1" = best third,
 * "L2" = second in the league) once the groups or league are finished.
 */

export type DrawFormat = "league" | "knockout" | "groups_knockout";
export type Stage = "group" | "league" | "r32" | "r16" | "qf" | "sf" | "final" | "third";

export interface DrawOptions {
  format: DrawFormat;
  /** groups_knockout: how many groups */
  groups: number;
  /** groups_knockout: how many go through from each group */
  qualify: 1 | 2;
  /** fill the bracket up to a full round with the best next-placed teams (e.g. best thirds) */
  fillBest: boolean;
  /** league: semi-finals and final for the top four */
  playoff: boolean;
  /** minutes per match on a court, including changeover */
  slotMinutes: number;
}

export const defaultOptions = (teams: number, format: DrawFormat, matchFormat: MatchFormat): DrawOptions => ({
  format, groups: Math.max(2, Math.round(teams / 4)), qualify: 2, fillBest: true, playoff: teams >= 4,
  slotMinutes: matchFormat === "bo3" ? 75 : 40,
});

export interface PlanMatch {
  key: string;
  stage: Stage;
  /** order of play: group/league rounds first, then knockout rounds */
  round: number;
  group: number | null;
  teamA: string | null;
  teamB: string | null;
  sourceA: string | null;
  sourceB: string | null;
  next: { key: string; slot: "a" | "b" } | null;
}

export interface DrawPlan { groups: string[][]; matches: PlanMatch[] }

const LETTERS = "ABCDEFGHIJKLMNOP";
export const groupLetter = (i: number) => LETTERS[i] ?? String(i + 1);
const pow2 = (n: number) => { let p = 1; while (p < n) p *= 2; return p; };
const stageFor = (matchesInRound: number): Stage =>
  matchesInRound >= 16 ? "r32" : matchesInRound === 8 ? "r16" : matchesInRound === 4 ? "qf" : matchesInRound === 2 ? "sf" : "final";

type Entrant = { team: string } | { source: string } | { bye: true } | { winnerOf: string };

/** A full bracket from entrants already in bracket order (length a power of two). Byes go straight through. */
function bracket(entrants: Entrant[], firstRound: number): PlanMatch[] {
  const out: PlanMatch[] = [];
  let slots = entrants;
  let round = firstRound;
  while (slots.length > 1) {
    const next: Entrant[] = [];
    const stage = stageFor(slots.length / 2);
    for (let i = 0; i < slots.length; i += 2) {
      const x = slots[i]!, y = slots[i + 1]!;
      if ("bye" in x) { next.push(y); continue; }
      if ("bye" in y) { next.push(x); continue; }
      const key = `${stage}-${i / 2}`;
      const m: PlanMatch = {
        key, stage, round, group: null,
        teamA: "team" in x ? x.team : null, teamB: "team" in y ? y.team : null,
        sourceA: "source" in x ? x.source : null, sourceB: "source" in y ? y.source : null, next: null,
      };
      for (const [e, slot] of [[x, "a"], [y, "b"]] as const) {
        if ("winnerOf" in e) out.find(o => o.key === e.winnerOf)!.next = { key, slot };
      }
      out.push(m);
      next.push({ winnerOf: key });
    }
    slots = next;
    round++;
  }
  return out;
}

/** Seeds (best first) into bracket positions; missing seeds are byes, which meet the top seeds. */
function seeded(seeds: Entrant[]): Entrant[] {
  const size = pow2(Math.max(2, seeds.length));
  return bracketOrder(size).map(s => seeds[s - 1] ?? { bye: true as const });
}

const groupOf = (src: string) => /^\d([A-Z])$/.exec(src)?.[1] ?? null;

/**
 * Swap entrants so two teams from the same group don't meet in the first knockout round, where possible.
 * Only lower-placed teams move: group winners keep their spots, so 1A meets 2B and 1B meets 2A.
 */
function separateGroups(order: Entrant[]): Entrant[] {
  const e = [...order];
  const g = (x: Entrant) => ("source" in x ? groupOf(x.source) : null);
  const place = (x: Entrant) => ("source" in x ? Number(x.source[0]) || 9 : 9);
  // index of the lower-placed entrant in the pair starting at i
  const lower = (i: number) => (place(e[i]!) > place(e[i + 1]!) ? i : i + 1);
  for (let i = 0; i < e.length; i += 2) {
    if (!g(e[i]!) || g(e[i]!) !== g(e[i + 1]!)) continue;
    const li = lower(i), ki = li === i ? i + 1 : i;
    for (let j = 0; j < e.length; j += 2) {
      if (j === i) continue;
      const lj = lower(j), kj = lj === j ? j + 1 : j;
      // swap the two lower-placed entrants if that fixes this pair without breaking the other
      if (g(e[ki]!) !== g(e[lj]!) && g(e[kj]!) !== g(e[li]!)) { [e[li], e[lj]] = [e[lj]!, e[li]!]; break; }
    }
  }
  return e;
}

/** Teams are given best first (seed 1 first). */
export function makeDraw(teams: readonly string[], o: DrawOptions): DrawPlan {
  if (teams.length < 2) return { groups: [], matches: [] };

  if (o.format === "knockout") return { groups: [], matches: bracket(seeded(teams.map(t => ({ team: t }))), 1) };

  if (o.format === "league") {
    const rounds = roundRobin(teams);
    const matches: PlanMatch[] = rounds.flatMap((r, ri) => r.map(([a, b], mi) => ({
      key: `L-${ri}-${mi}`, stage: "league" as const, round: ri + 1, group: 0, teamA: a, teamB: b,
      sourceA: null, sourceB: null, next: null,
    })));
    if (o.playoff && teams.length >= 4) {
      matches.push(...bracket(seeded(["L1", "L2", "L3", "L4"].map(s => ({ source: s }))), rounds.length + 1));
    }
    return { groups: [[...teams]], matches };
  }

  const g = Math.min(Math.max(1, o.groups), Math.floor(teams.length / 2));
  const groups = snakeGroups(teams, g);
  const matches: PlanMatch[] = [];
  let lastRound = 0;
  groups.forEach((members, gi) => {
    roundRobin(members).forEach((r, ri) => {
      lastRound = Math.max(lastRound, ri + 1);
      r.forEach(([a, b], mi) => matches.push({
        key: `G${gi}-${ri}-${mi}`, stage: "group", round: ri + 1, group: gi, teamA: a, teamB: b,
        sourceA: null, sourceB: null, next: null,
      }));
    });
  });
  const qualify = Math.min(o.qualify, Math.min(...groups.map(x => x.length)));
  // winners first (A, B, C…), then runners-up in reverse group order, then the best next-placed
  const seeds: Entrant[] = groups.map((_, gi) => ({ source: `1${groupLetter(gi)}` }));
  if (qualify >= 2) for (let gi = g - 1; gi >= 0; gi--) seeds.push({ source: `2${groupLetter(gi)}` });
  const extraPlace = qualify + 1;
  const room = pow2(seeds.length) - seeds.length;
  const extraAvailable = groups.filter(x => x.length >= extraPlace).length;
  if (o.fillBest) for (let i = 1; i <= Math.min(room, extraAvailable); i++) seeds.push({ source: `${extraPlace}#${i}` });
  if (seeds.length >= 2) matches.push(...bracket(separateGroups(seeded(seeds)), lastRound + 1));
  return { groups, matches };
}

/** Results as the engine needs them. */
export interface MatchState {
  id: string; stage: Stage; round: number; group: number | null;
  teamA: string | null; teamB: string | null; sourceA: string | null; sourceB: string | null;
  next: { id: string; slot: "a" | "b" } | null;
  sets: SetScore[] | null; winner: string | null;
}

const isPool = (m: MatchState) => m.stage === "group" || m.stage === "league";
const played = (ms: MatchState[]): PlayedMatch[] =>
  ms.filter(m => m.winner && m.sets && m.teamA && m.teamB).map(m => ({ teamA: m.teamA!, teamB: m.teamB!, sets: m.sets! }));

/** Group tables (or the league table, as group 0) from the results so far. */
export function groupTables(groups: readonly string[][], matches: readonly MatchState[]): StandingRow[][] {
  return groups.map((members, gi) => standings(members, played(matches.filter(m => isPool(m) && m.group === gi))));
}

/** Who a source points to, once every group/league match is decided; otherwise null. */
export function resolver(groups: readonly string[][], matches: readonly MatchState[]) {
  const pool = matches.filter(isPool);
  if (!pool.length || pool.some(m => !m.winner)) return () => null;
  const tables = groupTables(groups, matches);
  return (src: string): string | null => {
    let r = /^L(\d+)$/.exec(src);
    if (r) return tables[0]?.[Number(r[1]) - 1]?.team ?? null;
    r = /^(\d)([A-Z])$/.exec(src);
    if (r) return tables[LETTERS.indexOf(r[2]!)]?.[Number(r[1]) - 1]?.team ?? null;
    r = /^(\d)#(\d+)$/.exec(src);
    if (r) {
      // the n-th placed team of every group, best first; points per match so group sizes don't matter
      const place = Number(r[1]) - 1;
      const rows = tables.map(t => t[place]).filter((x): x is StandingRow => !!x)
        .sort((x, y) => y.points / Math.max(1, y.played) - x.points / Math.max(1, x.played) || y.setDiff - x.setDiff || y.gameDiff - x.gameDiff);
      return rows[Number(r[2]) - 1]?.team ?? null;
    }
    return null;
  };
}

/**
 * Put every knockout team where it belongs after a result changes. A slot whose team changes loses
 * the result it had (and so on down the bracket). Returns the matches that changed and the ones
 * whose results were cleared.
 */
export function settle(groups: readonly string[][], matches: MatchState[]) {
  const resolve = resolver(groups, matches);
  const feeders = new Map<string, MatchState>();
  for (const m of matches) if (m.next) feeders.set(`${m.next.id}:${m.next.slot}`, m);
  const changed = new Set<string>(), cleared: string[] = [];
  const ko = matches.filter(m => !isPool(m)).sort((x, y) => x.round - y.round);
  for (const m of ko) {
    for (const slot of ["a", "b"] as const) {
      const feeder = feeders.get(`${m.id}:${slot}`);
      const source = slot === "a" ? m.sourceA : m.sourceB;
      if (!feeder && !source) continue;
      const want = feeder ? feeder.winner : resolve(source!);
      const key = slot === "a" ? "teamA" : "teamB";
      if (m[key] === want) continue;
      m[key] = want;
      changed.add(m.id);
      if (m.winner) { m.winner = null; m.sets = null; cleared.push(m.id); }
    }
  }
  return { changed, cleared };
}

export type ResultInput = { type: "played"; sets: SetScore[] } | { type: "walkover"; winner: "a" | "b" };

/** Check a result and say who won. */
export function judge(format: MatchFormat, r: ResultInput): { ok: true; side: "a" | "b"; sets: SetScore[] } | { ok: false } {
  if (r.type === "walkover") {
    const n = format === "oneSet" ? 1 : 2;
    return { ok: true, side: r.winner, sets: Array.from({ length: n }, () => (r.winner === "a" ? { a: 6, b: 0 } : { a: 0, b: 6 })) };
  }
  const o = matchOutcome(format, r.sets);
  return o.ok ? { ok: true, side: o.winner, sets: r.sets } : { ok: false };
}

export interface Slot { id: string; round: number; teams: (string | null)[]; feeders: string[] }

/**
 * Courts and start times. Matches go in round order into the earliest slot where a court is free,
 * neither team is already playing, and every match feeding it has finished (one slot earlier).
 * Knockout matches waiting for groups start after the last group match.
 */
export function schedule(ms: Slot[], courts: number, start: Date, slotMinutes: number) {
  const n = Math.max(1, courts);
  const used = new Map<number, number>();
  const busy = new Map<number, Set<string>>();
  const at = new Map<string, number>();
  const out = new Map<string, { court: number; at: Date }>();
  const poolEnd = { v: -1 };
  for (const m of [...ms].sort((x, y) => x.round - y.round)) {
    const isKo = m.feeders.length > 0 || m.teams.every(t => t == null) || m.teams.some(t => t == null);
    let slot = Math.max(0, ...m.feeders.map(f => (at.get(f) ?? -1) + 1));
    if (isKo) slot = Math.max(slot, poolEnd.v + 1);
    for (;; slot++) {
      const b = busy.get(slot) ?? new Set<string>();
      if ((used.get(slot) ?? 0) < n && !m.teams.some(t => t && b.has(t))) break;
    }
    const court = used.get(slot) ?? 0;
    used.set(slot, court + 1);
    const b = busy.get(slot) ?? new Set<string>();
    m.teams.forEach(t => t && b.add(t));
    busy.set(slot, b);
    at.set(m.id, slot);
    if (!isKo) poolEnd.v = Math.max(poolEnd.v, slot);
    out.set(m.id, { court, at: new Date(+start + slot * slotMinutes * 60_000) });
  }
  return out;
}

export const STAGE_ORDER: Stage[] = ["group", "league", "r32", "r16", "qf", "sf", "third", "final"];
