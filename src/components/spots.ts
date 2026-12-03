import { fill, type Dict } from "@/i18n";
import { filled } from "@/lib/data/types";

export { filled };

/** "8 of 16 teams" for competition, "14 of 32 players" for social play. */
export function spotsText(t: Dict, x: Parameters<typeof filled>[0]) {
  const f = filled(x);
  return x.playType === "social" ? fill(t.play.socialCount, { n: f.n, cap: f.c }) : fill(t.site.teams, { n: f.n, c: f.c });
}
