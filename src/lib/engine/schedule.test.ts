import { describe, expect, it } from "vitest";
import { knockoutFirstRound, roundRobin, snakeGroups } from "./schedule";

describe("roundRobin", () => {
  it("plays everyone once with no team twice in a round", () => {
    const teams = ["A", "B", "C", "D", "E"];
    const rounds = roundRobin(teams);
    const pairs = rounds.flat().map(([a, b]) => [a, b].sort().join("-"));
    expect(new Set(pairs).size).toBe(10);
    expect(pairs).toHaveLength(10);
    for (const r of rounds) {
      const seen = r.flat();
      expect(new Set(seen).size).toBe(seen.length);
    }
  });

  it("uses n-1 rounds for an even count", () => {
    expect(roundRobin(["A", "B", "C", "D"])).toHaveLength(3);
  });
});

describe("snakeGroups", () => {
  it("snakes seeds across groups", () => {
    const g = snakeGroups(["1", "2", "3", "4", "5", "6", "7", "8"], 2);
    expect(g).toEqual([["1", "4", "5", "8"], ["2", "3", "6", "7"]]);
  });

  it("keeps group sizes within one of each other", () => {
    const g = snakeGroups(Array.from({ length: 10 }, (_, i) => String(i + 1)), 3);
    const sizes = g.map(x => x.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
});

describe("knockoutFirstRound", () => {
  it("pairs 1v8, 4v5, 3v6, 2v7 in bracket order for 8 teams", () => {
    const seeds = ["1", "2", "3", "4", "5", "6", "7", "8"];
    expect(knockoutFirstRound(seeds)).toEqual([["1", "8"], ["4", "5"], ["3", "6"], ["2", "7"]]);
  });

  it("gives byes to the top seeds when the count is not a power of two", () => {
    const r = knockoutFirstRound(["1", "2", "3", "4", "5", "6"]);
    expect(r).toHaveLength(4);
    expect(r).toContainEqual(["1", null]);
    expect(r).toContainEqual(["2", null]);
    expect(r.filter(([, b]) => b === null)).toHaveLength(2);
  });
});
