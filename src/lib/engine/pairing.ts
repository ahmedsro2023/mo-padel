export type PlaySide = "right" | "left" | "both";
export interface PoolPlayer {
  id: string;
  rating: number;
  side: PlaySide;
}

/** Tenths as integers, so 3.4 + 3.6 compares equal to 7.0. */
const tenths = (n: number) => Math.round(n * 10);

/** Who plays right (drive) and who plays left (revés). A same-side pair is flagged, not blocked. */
export function assignSides(a: PoolPlayer, b: PoolPlayer): { right: string; left: string; clash: boolean } {
  const clash = a.side === b.side && a.side !== "both";
  // On a clash the first player (the captain) keeps their side.
  const aGoesLeft = clash ? a.side === "left" : a.side === "left" || b.side === "right";
  return aGoesLeft ? { right: b.id, left: a.id, clash } : { right: a.id, left: b.id, clash };
}

function sideTier(me: PlaySide, other: PlaySide): number {
  if ((me === "right" && other === "left") || (me === "left" && other === "right")) return 0;
  if (me === "both" || other === "both") return 1;
  return 2;
}

/** Complementary side first, then closest rating; partners over the team cap are dropped. */
export function suggestPartners<P extends PoolPlayer>(me: PoolPlayer, pool: readonly P[], teamCap?: number | null): P[] {
  return pool
    .filter(p => p.id !== me.id)
    .filter(p => teamCap == null || tenths(me.rating) + tenths(p.rating) <= tenths(teamCap))
    .map(p => ({ p, tier: sideTier(me.side, p.side), gap: Math.abs(tenths(p.rating) - tenths(me.rating)) }))
    .sort((x, y) => x.tier - y.tier || x.gap - y.gap)
    .map(x => x.p);
}
