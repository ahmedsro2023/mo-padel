/**
 * Social play on the day: who plays, who rests, who partners whom, and the live standings.
 * Pure functions: the caller loads the players and finished matches and saves what comes back.
 *
 * Formats (pairing and movement), scoring and ranking are separate settings:
 * - americano: rotating partners and opponents, as few repeats as possible
 * - mexicano: next round from the live standings (1 & 4 vs 2 & 3 on each court, top players on court 1)
 * - ladder: courts ranked; winners move up a court, losers down; partners split every round
 * - king: like the ladder, but a winning pair stays together
 * - open: balanced matches by level, no standings needed
 * - fixed: fixed partner americano — pairs stay together, opponents rotate; ranked by points
 * - league: fixed partner league — pairs play every other pair once if time allows; ranked by wins
 */

export type SocialFormat = "americano" | "mexicano" | "ladder" | "king" | "open" | "fixed" | "league";
/** mixed: spread levels across the courts. similar: players of a similar level meet. */
export type Balance = "mixed" | "similar";
/** The night planned up front: first match time and the length of one round. */
export interface NightPlan { start: string; matchMin: number; gapMin: number; rounds: number }
export const PAIR_FORMATS: readonly SocialFormat[] = ["fixed", "league"];
/** points: fixed total (e.g. 24 → 14–10). race: first to N games. timed: games until time runs out, at most N. */
export type ScoreMode = "points" | "race" | "timed";

export interface LiveConfig {
  format: SocialFormat;
  scoring: ScoreMode;
  target: number;
  /** court names, top court first (ladder and king move players along this order) */
  courts: string[];
  /** most matches in a row before a rest (0 = no limit) */
  maxStreak: number;
  balance?: Balance;
  /** fixed and league: the pairs, as live player ids */
  pairs?: [string, string][];
  plan?: NightPlan | null;
}

export const DEFAULT_LIVE: LiveConfig = { format: "americano", scoring: "points", target: 24, courts: ["1", "2"], maxStreak: 0 };
/** Mo's short rounds: 15 minutes or first to 4 games, winners move up, partners split, at most 2 in a row. */
export const MO_PRESET: Omit<LiveConfig, "courts"> = { format: "ladder", scoring: "timed", target: 4, maxStreak: 2 };

export interface LivePlayer { id: string; name: string; rating: number }
export interface LiveMatch {
  round: number;
  /** index into config.courts; 0 = top court */
  court: number;
  a: [string, string];
  b: [string, string];
  scoreA: number | null;
  scoreB: number | null;
}
export interface NewMatch { court: number; a: [string, string]; b: [string, string] }

export function validScore(cfg: Pick<LiveConfig, "scoring" | "target">, a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return false;
  if (cfg.scoring === "points") return a + b === cfg.target;
  if (cfg.scoring === "race") return Math.max(a, b) === cfg.target && Math.min(a, b) < cfg.target;
  return Math.max(a, b) <= cfg.target;
}

const done = (m: LiveMatch) => m.scoreA != null && m.scoreB != null;

export interface Standing {
  id: string; name: string; rank: number; played: number; wins: number; draws: number; losses: number;
  pointsFor: number; pointsAgainst: number; diff: number;
}

/** Individual standings: each partner is credited with the team's score. */
export function liveStandings(players: readonly LivePlayer[], matches: readonly LiveMatch[], format: SocialFormat): Standing[] {
  const rows = new Map<string, Standing>(players.map(p => [p.id, {
    id: p.id, name: p.name, rank: 0, played: 0, wins: 0, draws: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, diff: 0,
  }]));
  for (const m of matches) {
    if (!done(m)) continue;
    for (const [team, us, them] of [[m.a, m.scoreA!, m.scoreB!], [m.b, m.scoreB!, m.scoreA!]] as const) {
      for (const id of team) {
        const r = rows.get(id);
        if (!r) continue;
        r.played++;
        r.pointsFor += us;
        r.pointsAgainst += them;
        if (us > them) r.wins++; else if (us < them) r.losses++; else r.draws++;
      }
    }
  }
  const list = [...rows.values()].map(r => ({ ...r, diff: r.pointsFor - r.pointsAgainst }));
  const byPoints = format === "americano" || format === "mexicano" || format === "open" || format === "fixed";
  list.sort((x, y) => byPoints
    ? y.pointsFor - x.pointsFor || y.diff - x.diff || y.wins - x.wins || x.name.localeCompare(y.name)
    : y.wins - x.wins || y.diff - x.diff || y.pointsFor - x.pointsFor || x.name.localeCompare(y.name));
  list.forEach((r, i) => { r.rank = i + 1; });
  return list;
}

interface Load { played: number; last: number; streak: number }

/** Matches played, last round played and the current run of rounds in a row, per player. */
function loads(ids: readonly string[], matches: readonly LiveMatch[], round: number): Map<string, Load> {
  const byRound = new Map<number, Set<string>>();
  for (const m of matches) {
    const s = byRound.get(m.round) ?? new Set<string>();
    [...m.a, ...m.b].forEach(id => s.add(id));
    byRound.set(m.round, s);
  }
  return new Map(ids.map(id => {
    let played = 0, last = -1, streak = 0;
    for (const [r, s] of byRound) if (s.has(id)) { played++; last = Math.max(last, r); }
    for (let r = round - 1; r >= 1 && byRound.get(r)?.has(id); r--) streak++;
    return [id, { played, last, streak }];
  }));
}

/**
 * Who plays this round: fewest matches first, then longest rest; players who hit the streak limit
 * rest when someone else can take the place.
 */
export function pickPlaying(players: readonly LivePlayer[], matches: readonly LiveMatch[], courts: number, maxStreak: number, round: number, rnd = Math.random) {
  const slots = Math.min(courts * 4, Math.floor(players.length / 4) * 4);
  const ld = loads(players.map(p => p.id), matches, round);
  const tie = new Map(players.map(p => [p.id, rnd()]));
  const order = [...players].sort((x, y) => {
    const a = ld.get(x.id)!, b = ld.get(y.id)!;
    const capA = maxStreak > 0 && a.streak >= maxStreak ? 1 : 0, capB = maxStreak > 0 && b.streak >= maxStreak ? 1 : 0;
    return capA - capB || a.played - b.played || a.last - b.last || tie.get(x.id)! - tie.get(y.id)!;
  });
  return { playing: order.slice(0, slots), resting: order.slice(slots) };
}

type Counts = Map<string, number>;
const key = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);
const bump = (c: Counts, x: string, y: string) => c.set(key(x, y), (c.get(key(x, y)) ?? 0) + 1);

function history(matches: readonly LiveMatch[]) {
  const partners: Counts = new Map(), opponents: Counts = new Map();
  for (const m of matches) {
    bump(partners, m.a[0], m.a[1]);
    bump(partners, m.b[0], m.b[1]);
    for (const x of m.a) for (const y of m.b) bump(opponents, x, y);
  }
  return { partners, opponents };
}

/** Best/worst with the two middle players: the fairest split of four by level. */
function balanced(g: LivePlayer[], avoid?: Counts): { a: [string, string]; b: [string, string] } {
  const s = [...g].sort((x, y) => y.rating - x.rating);
  const options: [[number, number], [number, number]][] = [[[0, 3], [1, 2]], [[0, 2], [1, 3]], [[0, 1], [2, 3]]];
  let best = options[0]!, bestCost = Infinity;
  for (const [p, q] of options) {
    const gap = Math.abs(s[p[0]]!.rating + s[p[1]]!.rating - s[q[0]]!.rating - s[q[1]]!.rating);
    const rep = avoid ? (avoid.get(key(s[p[0]]!.id, s[p[1]]!.id)) ?? 0) + (avoid.get(key(s[q[0]]!.id, s[q[1]]!.id)) ?? 0) : 0;
    const cost = gap + rep * 3;
    if (cost < bestCost) { bestCost = cost; best = [p, q]; }
  }
  return { a: [s[best[0][0]]!.id, s[best[0][1]]!.id], b: [s[best[1][0]]!.id, s[best[1][1]]!.id] };
}

/** Random search for four-player groups and pairs with the fewest repeats (and, for open play, the closest levels). */
function searchRound(playing: LivePlayer[], matches: readonly LiveMatch[], levelWeight: number, rnd: () => number): NewMatch[] {
  const { partners, opponents } = history(matches);
  const cost = (ms: NewMatch[], by: Map<string, LivePlayer>) => ms.reduce((c, m) => {
    const r = (id: string) => by.get(id)!.rating;
    const all = [...m.a, ...m.b].map(r);
    return c + (partners.get(key(...m.a)) ?? 0) * 10 + (partners.get(key(...m.b)) ?? 0) * 10
      + m.a.reduce((s, x) => s + m.b.reduce((t, y) => t + (opponents.get(key(x, y)) ?? 0) * 2, 0), 0)
      + Math.abs(r(m.a[0]) + r(m.a[1]) - r(m.b[0]) - r(m.b[1])) * (1 + levelWeight)
      + (Math.max(...all) - Math.min(...all)) * levelWeight;
  }, 0);
  const by = new Map(playing.map(p => [p.id, p]));
  let best: NewMatch[] = [], bestCost = Infinity;
  for (let i = 0; i < 300; i++) {
    const pool = i === 0 && levelWeight > 0 ? [...playing].sort((x, y) => y.rating - x.rating) : shuffle(playing, rnd);
    const ms: NewMatch[] = [];
    for (let g = 0; g + 4 <= pool.length; g += 4) ms.push({ court: g / 4, ...balanced(pool.slice(g, g + 4), partners) });
    const c = cost(ms, by);
    if (c < bestCost) { bestCost = c; best = ms; }
  }
  return best;
}

function shuffle<T>(xs: readonly T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/**
 * Ladder / king: where each player goes after the last round. Winners move up a court, losers
 * down (top winners and bottom losers stay); a draw stays. New or rested players join at the bottom.
 */
function ladderOrder(playing: LivePlayer[], matches: readonly LiveMatch[], courts: number) {
  const lastRound = Math.max(0, ...matches.map(m => m.round));
  const target = new Map<string, number>();
  for (const m of matches.filter(x => x.round === lastRound && done(x))) {
    const up = Math.max(0, m.court - 1), down = Math.min(courts - 1, m.court + 1);
    const [aTo, bTo] = m.scoreA! > m.scoreB! ? [up, down] : m.scoreA! < m.scoreB! ? [down, up] : [m.court, m.court];
    // winners sort ahead of losers on the same court
    m.a.forEach(id => target.set(id, aTo * 10 + (m.scoreA! >= m.scoreB! ? 0 : 1)));
    m.b.forEach(id => target.set(id, bTo * 10 + (m.scoreB! >= m.scoreA! ? 0 : 1)));
  }
  return [...playing].sort((x, y) =>
    (target.get(x.id) ?? 1e6 - x.rating) - (target.get(y.id) ?? 1e6 - y.rating));
}

/** The next round's matches for the players taking part. */
export function nextRound(format: SocialFormat, playing: LivePlayer[], matches: readonly LiveMatch[], courts: number, rnd = Math.random, balance: Balance = "mixed"): NewMatch[] {
  if (playing.length < 4) return [];
  if (format === "americano") return searchRound(playing, matches, balance === "similar" ? 2 : 0, rnd);
  if (format === "open") return searchRound(playing, matches, 2, rnd);
  const { partners } = history(matches);
  let order: LivePlayer[];
  if (format === "mexicano") {
    const rank = new Map(liveStandings(playing, matches, "mexicano").map(s => [s.id, s.rank]));
    order = matches.some(done) ? [...playing].sort((x, y) => rank.get(x.id)! - rank.get(y.id)!) : [...playing].sort((x, y) => y.rating - x.rating);
  } else order = ladderOrder(playing, matches, courts);

  const lastRound = Math.max(0, ...matches.map(m => m.round));
  const out: NewMatch[] = [];
  for (let g = 0; g + 4 <= order.length; g += 4) {
    const four = order.slice(g, g + 4);
    if (format === "mexicano") {
      out.push({ court: g / 4, a: [four[0]!.id, four[3]!.id], b: [four[1]!.id, four[2]!.id] });
      continue;
    }
    if (format === "king") {
      // a pair that won together last round stays together
      const won = matches.filter(m => m.round === lastRound && done(m))
        .flatMap(m => (m.scoreA! > m.scoreB! ? [m.a] : m.scoreB! > m.scoreA! ? [m.b] : []))
        .find(p => four.some(x => x.id === p[0]) && four.some(x => x.id === p[1]));
      if (won) {
        const rest = four.filter(x => !won.includes(x.id)).map(x => x.id) as [string, string];
        out.push({ court: g / 4, a: [...won], b: rest });
        continue;
      }
    }
    // ladder (and king without a winning pair): split partners, balance by level
    out.push({ court: g / 4, ...balanced(four, partners) });
  }
  return out;
}

/** How a round will look before it is saved: matches plus who rests. */
export function planRound(cfg: LiveConfig, players: readonly LivePlayer[], matches: readonly LiveMatch[], rnd = Math.random) {
  const round = Math.max(0, ...matches.map(m => m.round)) + 1;
  if (PAIR_FORMATS.includes(cfg.format)) return planPairs(cfg, players, matches, round, rnd);
  const { playing, resting } = pickPlaying(players, matches, cfg.courts.length, cfg.maxStreak, round, rnd);
  return { round, matches: nextRound(cfg.format, playing, matches, cfg.courts.length, rnd, cfg.balance), resting: resting.map(p => p.id) };
}

/**
 * Fixed partners: the pairs who played least go on court, then pairs meet the pairs they have met
 * least (closest levels first when the night is "similar"). Courts are filled strongest first.
 */
function planPairs(cfg: LiveConfig, players: readonly LivePlayer[], matches: readonly LiveMatch[], round: number, rnd: () => number) {
  const by = new Map(players.map(p => [p.id, p]));
  const teams = (cfg.pairs ?? []).filter(([x, y]) => by.has(x) && by.has(y)).map(p => [...p] as [string, string]);
  const tk = (p: readonly string[]) => key(p[0]!, p[1]!);
  const played = new Map<string, number>(), last = new Map<string, number>(), met: Counts = new Map();
  for (const m of matches) {
    for (const side of [m.a, m.b]) { played.set(tk(side), (played.get(tk(side)) ?? 0) + 1); last.set(tk(side), Math.max(last.get(tk(side)) ?? 0, m.round)); }
    met.set(key(tk(m.a), tk(m.b)), (met.get(key(tk(m.a), tk(m.b))) ?? 0) + 1);
  }
  const tie = new Map(teams.map(p => [tk(p), rnd()]));
  const order = [...teams].sort((x, y) => (played.get(tk(x)) ?? 0) - (played.get(tk(y)) ?? 0)
    || (last.get(tk(x)) ?? 0) - (last.get(tk(y)) ?? 0) || tie.get(tk(x))! - tie.get(tk(y))!);
  const n = Math.min(cfg.courts.length * 2, Math.floor(teams.length / 2) * 2);
  const on = order.slice(0, n);
  const level = (p: [string, string]) => by.get(p[0])!.rating + by.get(p[1])!.rating;
  const w = cfg.balance === "similar" ? 2 : 0.5;
  let best: [[string, string], [string, string]][] = [], bestCost = Infinity;
  for (let i = 0; i < 300 && on.length; i++) {
    const pool = i === 0 ? [...on].sort((x, y) => level(y) - level(x)) : shuffle(on, rnd);
    const ms: [[string, string], [string, string]][] = [];
    for (let g = 0; g + 2 <= pool.length; g += 2) ms.push([pool[g]!, pool[g + 1]!]);
    const c = ms.reduce((s, [a, b]) => s + (met.get(key(tk(a), tk(b))) ?? 0) * 20 + Math.abs(level(a) - level(b)) * w, 0);
    if (c < bestCost) { bestCost = c; best = ms; }
  }
  best.sort((x, y) => level(y[0]) + level(y[1]) - level(x[0]) - level(x[1]));
  const playing = new Set(best.flat(2));
  return {
    round,
    matches: best.map(([a, b], court): NewMatch => ({ court, a, b })),
    resting: players.filter(p => !playing.has(p.id)).map(p => p.id),
  };
}

export function parseConfig(raw: unknown): LiveConfig {
  const r = (raw ?? {}) as Partial<LiveConfig>;
  const formats: SocialFormat[] = ["americano", "mexicano", "ladder", "king", "open", "fixed", "league"];
  const modes: ScoreMode[] = ["points", "race", "timed"];
  const courts = Array.isArray(r.courts) ? r.courts.map(c => String(c).trim().slice(0, 20)).filter(Boolean).slice(0, 16) : [];
  return {
    format: formats.includes(r.format as SocialFormat) ? r.format! : DEFAULT_LIVE.format,
    scoring: modes.includes(r.scoring as ScoreMode) ? r.scoring! : DEFAULT_LIVE.scoring,
    target: Number.isInteger(r.target) && r.target! >= 1 && r.target! <= 99 ? r.target! : DEFAULT_LIVE.target,
    courts: courts.length ? courts : DEFAULT_LIVE.courts,
    maxStreak: Number.isInteger(r.maxStreak) && r.maxStreak! >= 0 && r.maxStreak! <= 9 ? r.maxStreak! : 0,
    balance: r.balance === "similar" ? "similar" : "mixed",
    pairs: Array.isArray(r.pairs)
      ? r.pairs.filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === "string")).slice(0, 64)
      : [],
    plan: parsePlan(r.plan),
  };
}

function parsePlan(raw: unknown): NightPlan | null {
  const p = raw as Partial<NightPlan> | null | undefined;
  if (!p || typeof p.start !== "string" || Number.isNaN(Date.parse(p.start))) return null;
  const int = (v: unknown, lo: number, hi: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : null);
  const matchMin = int(p.matchMin, 5, 180), gapMin = int(p.gapMin, 0, 60), rounds = int(p.rounds, 1, 30);
  return matchMin && gapMin != null && rounds ? { start: p.start, matchMin, gapMin, rounds } : null;
}
