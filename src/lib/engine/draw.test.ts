import { describe, expect, it } from "vitest";
import { defaultOptions, makeDraw, settle, type MatchState, type PlanMatch } from "./draw";

const teams = (n: number) => Array.from({ length: n }, (_, i) => `T${i + 1}`);
const firstKo = (ms: PlanMatch[]) => {
  const ko = ms.filter(m => m.stage !== "group" && m.stage !== "league");
  const r = Math.min(...ko.map(m => m.round));
  return ko.filter(m => m.round === r).map(m => [m.sourceA, m.sourceB].sort().join(" v "));
};

describe("groups then knockout", () => {
  it("two groups: winners meet the other group's runner-up in the semis", () => {
    for (const n of [5, 6, 8]) {
      const d = makeDraw(teams(n), { ...defaultOptions(n, "groups_knockout", "oneSet"), groups: 2, qualify: 2, fillBest: false });
      expect(firstKo(d.matches).sort()).toEqual(["1A v 2B", "1B v 2A"]);
    }
  });

  it("four groups: every quarter-final is a winner against a runner-up from another group", () => {
    const d = makeDraw(teams(16), { ...defaultOptions(16, "groups_knockout", "oneSet"), groups: 4, qualify: 2, fillBest: false });
    const pairs = firstKo(d.matches);
    expect(pairs).toHaveLength(4);
    for (const p of pairs) {
      const [a, b] = p.split(" v ") as [string, string];
      expect(a[0]).toBe("1");
      expect(b[0]).toBe("2");
      expect(a[1]).not.toBe(b[1]);
    }
  });

  it("group results put the right teams into the knockout", () => {
    const plan = makeDraw(teams(6), { ...defaultOptions(6, "groups_knockout", "oneSet"), groups: 2, qualify: 2, fillBest: false });
    const ms: MatchState[] = plan.matches.map(m => ({
      id: m.key, stage: m.stage, round: m.round, group: m.group, teamA: m.teamA, teamB: m.teamB, sourceA: m.sourceA, sourceB: m.sourceB,
      next: m.next ? { id: m.next.key, slot: m.next.slot } : null, sets: null, winner: null,
    }));
    // in each group the lower team number (better seed) always wins 6-2
    for (const m of ms.filter(x => x.stage === "group")) {
      const aWins = Number(m.teamA!.slice(1)) < Number(m.teamB!.slice(1));
      m.winner = aWins ? m.teamA : m.teamB;
      m.sets = [aWins ? { a: 6, b: 2 } : { a: 2, b: 6 }];
    }
    settle(plan.groups, ms);
    const [ga, gb] = plan.groups as [string[], string[]];
    const best = (g: string[]) => [...g].sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));
    const semis = ms.filter(m => m.stage !== "group" && m.sourceA).map(m => [m.teamA, m.teamB].sort().join(" v ")).sort();
    expect(semis).toEqual([
      [best(ga)[0], best(gb)[1]].sort().join(" v "),
      [best(gb)[0], best(ga)[1]].sort().join(" v "),
    ].sort());
  });
});
