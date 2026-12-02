export type Pair<T> = [T, T];

/** Circle method. Odd counts get a bye each round (that team just sits out). */
export function roundRobin<T>(teams: readonly T[]): Pair<T>[][] {
  const list: (T | null)[] = [...teams];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const rounds: Pair<T>[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: Pair<T>[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a != null && b != null) round.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(round);
    // keep the first fixed, rotate the rest
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

/** Seeds (best first) snaked across groups: 1→A, 2→B, 3→B, 4→A, … */
export function snakeGroups<T>(seeds: readonly T[], groupCount: number): T[][] {
  const groups: T[][] = Array.from({ length: groupCount }, () => []);
  seeds.forEach((s, i) => {
    const lap = Math.floor(i / groupCount);
    const pos = i % groupCount;
    groups[lap % 2 === 0 ? pos : groupCount - 1 - pos]!.push(s);
  });
  return groups;
}

/** Standard bracket order (1-based seeds) for a power-of-two size. */
export function bracketOrder(size: number): number[] {
  let order = [1];
  for (let n = 2; n <= size; n *= 2) {
    order = order.flatMap((s, i) => (i % 2 === 0 ? [s, n + 1 - s] : [n + 1 - s, s]));
  }
  return order;
}

/**
 * First round of a seeded knockout. Missing seeds become byes (null),
 * which always land against the top seeds.
 */
export function knockoutFirstRound<T>(seeds: readonly T[]): [T, T | null][] {
  let size = 1;
  while (size < seeds.length) size *= 2;
  const order = bracketOrder(size);
  const pairs: [T, T | null][] = [];
  for (let i = 0; i < order.length; i += 2) {
    const [hi, lo] = [Math.min(order[i]!, order[i + 1]!), Math.max(order[i]!, order[i + 1]!)];
    const a = seeds[hi - 1];
    if (a === undefined) continue;
    pairs.push([a, seeds[lo - 1] ?? null]);
  }
  return pairs;
}
