export type MatchFormat = "oneSet" | "bo3";
export type Side = "a" | "b";
export interface SetScore {
  a: number;
  b: number;
}

const isCount = (n: number) => Number.isInteger(n) && n >= 0;

/** 6-0…6-4, 7-5, 7-6 (tie-break at 6-6), either way round. */
export function isValidSet(a: number, b: number): boolean {
  if (!isCount(a) || !isCount(b)) return false;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi === 6) return lo <= 4;
  if (hi === 7) return lo === 5 || lo === 6;
  return false;
}

/** First to 10, win by 2; past 10 the gap must be exactly 2. */
export function isValidSuperTiebreak(a: number, b: number): boolean {
  if (!isCount(a) || !isCount(b)) return false;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi < 10) return false;
  return hi === 10 ? lo <= 8 : hi - lo === 2;
}

export type Outcome =
  | { ok: true; winner: Side; setsA: number; setsB: number }
  | { ok: false; error: "invalid_set" | "too_many_sets" | "incomplete" };

export function matchOutcome(format: MatchFormat, sets: readonly SetScore[]): Outcome {
  const need = format === "oneSet" ? 1 : 2;
  let setsA = 0;
  let setsB = 0;
  for (let i = 0; i < sets.length; i++) {
    if (setsA === need || setsB === need) return { ok: false, error: "too_many_sets" };
    const s = sets[i]!;
    const decider = format === "bo3" && i === 2;
    const valid = decider ? isValidSuperTiebreak(s.a, s.b) : isValidSet(s.a, s.b);
    if (!valid) return { ok: false, error: "invalid_set" };
    if (s.a > s.b) setsA++;
    else setsB++;
  }
  if (setsA === need) return { ok: true, winner: "a", setsA, setsB };
  if (setsB === need) return { ok: true, winner: "b", setsA, setsB };
  return { ok: false, error: "incomplete" };
}

/** Walkover: the team that showed up wins 6-0 in every set needed. */
export function walkoverSets(format: MatchFormat, winner: Side): SetScore[] {
  const n = format === "oneSet" ? 1 : 2;
  return Array.from({ length: n }, () => (winner === "a" ? { a: 6, b: 0 } : { a: 0, b: 6 }));
}
