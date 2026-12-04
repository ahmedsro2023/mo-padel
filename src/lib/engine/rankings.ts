import { groupTables, type MatchState } from "./draw";

/**
 * Published ranking rules. Every point comes from a result that was entered; nothing is guessed.
 * Tournament: 3 for a win, 1 for playing and losing, 0 for losing by walkover,
 * plus 10 for the title, 6 for the final, 3 for third place (or a lost semi-final when there is no 3rd-place match).
 * Social day: 2 for a win, 1 for a draw or a loss (you came and played).
 */
export const POINTS = {
  win: 3, loss: 1, walkoverLoss: 0,
  socialWin: 2, socialDraw: 1, socialLoss: 1,
  champion: 10, runnerUp: 6, third: 3,
} as const;
export type RankKind = keyof typeof POINTS;

export interface RankEvent { player: string; kind: RankKind; tournament: string }
export interface RankRow {
  player: string; rank: number; points: number; played: number; wins: number; events: number; titles: number;
}

const PLAYED = new Set<RankKind>(["win", "loss", "walkoverLoss", "socialWin", "socialDraw", "socialLoss"]);
const WON = new Set<RankKind>(["win", "socialWin"]);

/** Most points first; then more wins, then fewer matches (same points from fewer games), then more events. */
export function rankPlayers(events: readonly RankEvent[]): RankRow[] {
  const rows = new Map<string, RankRow & { seen: Set<string> }>();
  for (const e of events) {
    let r = rows.get(e.player);
    if (!r) rows.set(e.player, r = { player: e.player, rank: 0, points: 0, played: 0, wins: 0, events: 0, titles: 0, seen: new Set() });
    r.points += POINTS[e.kind];
    if (PLAYED.has(e.kind)) r.played++;
    if (WON.has(e.kind)) r.wins++;
    if (e.kind === "champion") r.titles++;
    r.seen.add(e.tournament);
  }
  const list = [...rows.values()].map(({ seen, ...r }) => ({ ...r, events: seen.size }));
  list.sort((a, b) => b.points - a.points || b.wins - a.wins || a.played - b.played || b.events - a.events || a.player.localeCompare(b.player));
  let prev: RankRow | null = null;
  list.forEach((r, i) => {
    const same = prev && prev.points === r.points && prev.wins === r.wins && prev.played === r.played;
    r.rank = same ? prev!.rank : i + 1;
    prev = r;
  });
  return list;
}

export interface Podium { first: string | null; second: string | null; third: string[] }

/** Who finished where, from the draw. Empty until the final (or the whole league) is decided. */
export function podium(groups: readonly string[][], matches: readonly MatchState[]): Podium {
  const empty: Podium = { first: null, second: null, third: [] };
  const other = (m: MatchState) => (m.winner === m.teamA ? m.teamB : m.teamA);
  const final = matches.find(m => m.stage === "final");
  if (final) {
    if (!final.winner) return empty;
    const third = matches.find(m => m.stage === "third");
    const thirds = third
      ? (third.winner ? [third.winner] : [])
      : matches.filter(m => m.stage === "sf" && m.winner).map(other).filter((x): x is string => !!x);
    return { first: final.winner, second: other(final), third: thirds };
  }
  const pool = matches.filter(m => m.stage === "league" || m.stage === "group");
  if (groups.length !== 1 || !pool.length || pool.some(m => !m.winner)) return empty;
  const [table] = groupTables(groups, matches);
  return { first: table?.[0]?.team ?? null, second: table?.[1]?.team ?? null, third: table?.[2] ? [table[2].team] : [] };
}

/** Ranking points for one tournament's results. `players` maps a team to its two players. */
export function tournamentEvents(
  tournament: string, groups: readonly string[][], matches: readonly (MatchState & { resultType: string | null })[],
  players: ReadonlyMap<string, readonly string[]>,
): RankEvent[] {
  const out: RankEvent[] = [];
  const add = (team: string | null | undefined, kind: RankKind) => {
    for (const p of (team && players.get(team)) || []) out.push({ player: p, kind, tournament });
  };
  for (const m of matches) {
    if (!m.winner || !m.teamA || !m.teamB) continue;
    const loser = m.winner === m.teamA ? m.teamB : m.teamA;
    add(m.winner, "win");
    add(loser, m.resultType === "walkover" ? "walkoverLoss" : "loss");
  }
  const p = podium(groups, matches);
  add(p.first, "champion");
  add(p.second, "runnerUp");
  for (const x of p.third) add(x, "third");
  return out;
}

/** Ranking points for one social day. Players are account ids (walk-ins without an account are left out). */
export function socialEvents(
  tournament: string,
  matches: readonly { a: readonly (string | null)[]; b: readonly (string | null)[]; scoreA: number | null; scoreB: number | null }[],
): RankEvent[] {
  const out: RankEvent[] = [];
  for (const m of matches) {
    if (m.scoreA == null || m.scoreB == null) continue;
    const kindA: RankKind = m.scoreA > m.scoreB ? "socialWin" : m.scoreA === m.scoreB ? "socialDraw" : "socialLoss";
    const kindB: RankKind = m.scoreB > m.scoreA ? "socialWin" : m.scoreA === m.scoreB ? "socialDraw" : "socialLoss";
    for (const p of m.a) if (p) out.push({ player: p, kind: kindA, tournament });
    for (const p of m.b) if (p) out.push({ player: p, kind: kindB, tournament });
  }
  return out;
}

export type Period = "week" | "month" | "lastMonth" | "year" | "all";
export const PERIODS: Period[] = ["week", "month", "lastMonth", "year", "all"];

/** Dubai has no daylight saving: always UTC+4. */
const OFFSET = 4 * 3600_000;

/** [from, to) for a period in Dubai time; null means open-ended. Weeks start on Monday. */
export function periodRange(p: Period, now: Date): { from: Date | null; to: Date | null } {
  const local = new Date(now.getTime() + OFFSET);
  const y = local.getUTCFullYear(), mo = local.getUTCMonth(), d = local.getUTCDate();
  const at = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd) - OFFSET);
  switch (p) {
    case "week": {
      const back = (local.getUTCDay() + 6) % 7;
      return { from: at(y, mo, d - back), to: at(y, mo, d - back + 7) };
    }
    case "month": return { from: at(y, mo, 1), to: at(y, mo + 1, 1) };
    case "lastMonth": return { from: at(y, mo - 1, 1), to: at(y, mo, 1) };
    case "year": return { from: at(y, 0, 1), to: at(y + 1, 0, 1) };
    default: return { from: null, to: null };
  }
}
