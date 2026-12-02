export interface PlayedSet {
  a: number;
  b: number;
  /** Counts as a set, never as games. */
  superTiebreak?: boolean;
}
export interface PlayedMatch {
  teamA: string;
  teamB: string;
  sets: readonly PlayedSet[];
}
export interface StandingRow {
  team: string;
  played: number;
  won: number;
  lost: number;
  points: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  gamesWon: number;
  gamesLost: number;
  gameDiff: number;
}

export const WIN_POINTS = 2;

function winnerOf(m: PlayedMatch): string | null {
  let a = 0;
  let b = 0;
  for (const s of m.sets) {
    if (s.a > s.b) a++;
    else b++;
  }
  if (a === b) return null;
  return a > b ? m.teamA : m.teamB;
}

/** Order: points → head-to-head (2-way ties only) → set diff → game diff → input order. */
export function standings(teams: readonly string[], matches: readonly PlayedMatch[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teams.map(team => [team, {
      team, played: 0, won: 0, lost: 0, points: 0, setsWon: 0, setsLost: 0, setDiff: 0, gamesWon: 0, gamesLost: 0, gameDiff: 0,
    }]),
  );
  for (const m of matches) {
    const A = rows.get(m.teamA);
    const B = rows.get(m.teamB);
    if (!A || !B) continue;
    const w = winnerOf(m);
    if (!w) continue;
    A.played++; B.played++;
    const [W, L] = w === m.teamA ? [A, B] : [B, A];
    W.won++; W.points += WIN_POINTS; L.lost++;
    for (const s of m.sets) {
      if (s.a > s.b) { A.setsWon++; B.setsLost++; } else { B.setsWon++; A.setsLost++; }
      if (!s.superTiebreak) {
        A.gamesWon += s.a; A.gamesLost += s.b;
        B.gamesWon += s.b; B.gamesLost += s.a;
      }
    }
  }
  for (const r of rows.values()) {
    r.setDiff = r.setsWon - r.setsLost;
    r.gameDiff = r.gamesWon - r.gamesLost;
  }

  const order = new Map(teams.map((t, i) => [t, i]));
  const byStats = (x: StandingRow, y: StandingRow) =>
    y.setDiff - x.setDiff || y.gameDiff - x.gameDiff || order.get(x.team)! - order.get(y.team)!;

  const sorted = [...rows.values()].sort((x, y) => y.points - x.points || byStats(x, y));

  // Within each points group: exactly two teams → head-to-head decides.
  const out: StandingRow[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j < sorted.length && sorted[j]!.points === sorted[i]!.points) j++;
    const group = sorted.slice(i, j);
    if (group.length === 2) {
      const [x, y] = group as [StandingRow, StandingRow];
      const h2h = matches.find(m =>
        (m.teamA === x.team && m.teamB === y.team) || (m.teamA === y.team && m.teamB === x.team));
      const w = h2h && winnerOf(h2h);
      if (w === y.team) group.reverse();
    }
    out.push(...group);
    i = j;
  }
  return out;
}
