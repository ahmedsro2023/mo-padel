/**
 * Planning a whole social night up front: how many rounds fit in the time window, how many
 * matches everyone gets, and the full schedule for the formats that don't depend on results.
 */
import { PAIR_FORMATS, planRound, type LiveConfig, type LiveMatch, type LivePlayer, type NightPlan, type SocialFormat } from "./social";

export const MAX_ROUNDS = 30;
/** formats whose every round can be made before a ball is hit; the others are made round by round from results */
export const PLANNED_FORMATS: readonly SocialFormat[] = ["americano", "open", "fixed", "league"];

export interface CapacityInput {
  players: number;
  courts: number;
  /** minutes after midnight; an end before the start runs past midnight */
  startMin: number;
  endMin: number;
  matchMin: number;
  gapMin: number;
  /** chosen rounds; null = as many as fit */
  rounds?: number | null;
  pairs?: boolean;
}

export interface Capacity {
  window: number;
  fit: number;
  rounds: number;
  courtsUsed: number;
  perRound: number;
  resting: number;
  matches: number;
  perPlayer: number;
  /** minutes after midnight when the last match ends (may pass 1440) */
  finish: number;
}

export function capacity(i: CapacityInput): Capacity {
  let window = i.endMin - i.startMin;
  if (window <= 0) window += 24 * 60;
  const slot = i.matchMin + i.gapMin;
  const fit = i.matchMin > 0 ? Math.max(0, Math.min(MAX_ROUNDS, Math.floor((window + i.gapMin) / slot))) : 0;
  const rounds = i.rounds ? Math.min(i.rounds, fit) : fit;
  const courtsUsed = i.pairs
    ? Math.min(i.courts, Math.floor(Math.floor(i.players / 2) / 2))
    : Math.min(i.courts, Math.floor(i.players / 4));
  const perRound = courtsUsed * 4;
  const matches = rounds * courtsUsed;
  return {
    window, fit, rounds, courtsUsed, perRound,
    resting: Math.max(0, i.players - perRound),
    matches,
    perPlayer: i.players ? Math.round((matches * 4 / i.players) * 10) / 10 : 0,
    finish: i.startMin + rounds * slot - (rounds ? i.gapMin : 0),
  };
}

/** The whole night (planned formats) or the first round (formats made from results). */
export function planNight(cfg: LiveConfig, players: readonly LivePlayer[], rounds: number, rnd = Math.random): LiveMatch[] {
  const n = PLANNED_FORMATS.includes(cfg.format) ? rounds : Math.min(1, rounds);
  const out: LiveMatch[] = [];
  for (let r = 0; r < n; r++) {
    const p = planRound(cfg, players, out, rnd);
    if (!p.matches.length) break;
    out.push(...p.matches.map(m => ({ ...m, round: p.round, scoreA: null, scoreB: null })));
  }
  return out;
}

/** When round `n` (from 1) starts. */
export function roundStart(plan: NightPlan, n: number): Date {
  return new Date(Date.parse(plan.start) + (n - 1) * (plan.matchMin + plan.gapMin) * 60_000);
}

export const pairFormat = (f: SocialFormat) => PAIR_FORMATS.includes(f);

/** Level words organizers use, mapped onto the 0–7 rating. */
export const LEVEL_WORDS: readonly [string, number][] = [
  ["beginner", 1.5], ["low intermediate", 2.5], ["intermediate", 3], ["high intermediate", 3.5], ["advanced", 4.5], ["pro", 5.5],
  ["مبتدئ", 1.5], ["متوسط منخفض", 2.5], ["متوسط", 3], ["متوسط عالي", 3.5], ["متقدم", 4.5], ["محترف", 5.5],
];

/** One pasted line: "Name, Level" or "Name - 3.5" or just "Name". Level null when missing or unknown. */
export function parsePlayerLine(line: string): { name: string; rating: number | null } | null {
  const parts = line.split(/[,،\t]|\s[-–]\s/).map(x => x.trim()).filter(Boolean);
  const name = (parts[0] ?? "").replace(/^\d+[.)]\s*/, "").slice(0, 40);
  if (name.length < 2) return null;
  const raw = (parts[1] ?? "").toLowerCase();
  const num = Number(raw.replace(",", "."));
  if (raw && Number.isFinite(num) && num >= 0 && num <= 7) return { name, rating: Math.round(num * 10) / 10 };
  const word = [...LEVEL_WORDS].sort((a, b) => b[0].length - a[0].length).find(([w]) => raw === w || raw.startsWith(w));
  return { name, rating: word ? word[1] : null };
}
