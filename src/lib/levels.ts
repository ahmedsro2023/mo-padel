/** Six level groups on the 0.0–7.0 scale (CLAUDE.md §3). The group is always derived, never stored. */
export const LEVEL_GROUPS = [
  { min: 0.0, max: 0.9 },
  { min: 1.0, max: 1.9 },
  { min: 2.0, max: 2.9 },
  { min: 3.0, max: 3.9 },
  { min: 4.0, max: 4.9 },
  { min: 5.0, max: 7.0 },
] as const;

/** Index into LEVEL_GROUPS (and into the i18n `levels` list). */
export function levelGroup(rating: number): number {
  const r = Math.round(rating * 10) / 10;
  const i = LEVEL_GROUPS.findIndex(g => r >= g.min && r <= g.max);
  return i === -1 ? (r < 0 ? 0 : LEVEL_GROUPS.length - 1) : i;
}

export const inRange = (rating: number, min: number, max: number) =>
  Math.round(rating * 10) >= Math.round(min * 10) && Math.round(rating * 10) <= Math.round(max * 10);
