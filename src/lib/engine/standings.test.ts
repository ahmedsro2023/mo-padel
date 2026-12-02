import { describe, expect, it } from "vitest";
import { standings, type PlayedMatch } from "./standings";

const m = (a: string, b: string, sets: [number, number][], superTb = false): PlayedMatch => ({
  teamA: a, teamB: b, sets: sets.map(([x, y], i) => ({ a: x, b: y, superTiebreak: superTb && i === 2 })),
});

describe("standings", () => {
  it("gives 2 points per win and sorts by points", () => {
    const rows = standings(["A", "B", "C"], [m("A", "B", [[6, 2]]), m("A", "C", [[6, 3]]), m("B", "C", [[6, 4]])]);
    expect(rows.map(r => r.team)).toEqual(["A", "B", "C"]);
    expect(rows[0]).toMatchObject({ played: 2, won: 2, points: 4, setDiff: 2, gameDiff: 7 });
  });

  it("breaks a 2-way tie by head-to-head before set difference", () => {
    // A and B both 1 win; B beat A; A has the better set/game diff.
    const rows = standings(["A", "B", "C"], [
      m("B", "A", [[6, 4]]),
      m("A", "C", [[6, 0]]),
      m("C", "B", [[6, 4]]),
    ]);
    // all three on 2 points → 3-way tie, h2h not used, set diff equal (0), game diff: A +4, B 0, C -4
    expect(rows.map(r => r.team)).toEqual(["A", "B", "C"]);

    const rows2 = standings(["A", "B", "C", "D"], [
      m("B", "A", [[7, 6]]),
      m("A", "C", [[6, 0]]),
      m("A", "D", [[6, 0]]),
      m("C", "B", [[7, 6]]),
      m("B", "D", [[6, 4]]),
      m("D", "C", [[6, 4]]),
    ]);
    // A and B on 4 points: B beat A. C and D on 2 points: D beat C.
    // A has the far better game difference, so only head-to-head puts B first.
    expect(rows2.map(r => r.team)).toEqual(["B", "A", "D", "C"]);
  });

  it("counts a super tie-break as a set but not as games", () => {
    const rows = standings(["A", "B"], [m("A", "B", [[6, 4], [3, 6], [10, 8]], true)]);
    const a = rows.find(r => r.team === "A")!;
    expect(a).toMatchObject({ setsWon: 2, setsLost: 1, gamesWon: 9, gamesLost: 10 });
  });

  it("lists teams with no matches", () => {
    const rows = standings(["A", "B"], []);
    expect(rows).toHaveLength(2);
    expect(rows.every(r => r.played === 0 && r.points === 0)).toBe(true);
  });
});
