import { describe, expect, it } from "vitest";
import { isValidSet, isValidSuperTiebreak, matchOutcome, walkoverSets } from "./scoring";

describe("isValidSet", () => {
  it.each([
    [6, 0], [6, 4], [4, 6], [7, 5], [7, 6], [6, 7],
  ])("accepts %i-%i", (a, b) => expect(isValidSet(a, b)).toBe(true));

  it.each([
    [6, 5], [5, 3], [7, 4], [8, 6], [6, 6], [0, 0], [-1, 6], [6.5, 2],
  ])("rejects %s-%s", (a, b) => expect(isValidSet(a, b)).toBe(false));
});

describe("isValidSuperTiebreak", () => {
  it.each([[10, 8], [12, 10], [3, 10], [15, 13]])("accepts %i-%i", (a, b) =>
    expect(isValidSuperTiebreak(a, b)).toBe(true));
  it.each([[10, 9], [9, 7], [13, 10], [11, 11]])("rejects %i-%i", (a, b) =>
    expect(isValidSuperTiebreak(a, b)).toBe(false));
});

describe("matchOutcome oneSet", () => {
  it("picks the set winner", () => {
    expect(matchOutcome("oneSet", [{ a: 6, b: 4 }])).toEqual({ ok: true, winner: "a", setsA: 1, setsB: 0 });
  });
  it("rejects extra sets", () => {
    expect(matchOutcome("oneSet", [{ a: 6, b: 4 }, { a: 6, b: 2 }]).ok).toBe(false);
  });
  it("rejects an invalid score", () => {
    expect(matchOutcome("oneSet", [{ a: 6, b: 5 }])).toMatchObject({ ok: false, error: "invalid_set" });
  });
});

describe("matchOutcome bo3", () => {
  it("wins in two straight sets", () => {
    expect(matchOutcome("bo3", [{ a: 4, b: 6 }, { a: 3, b: 6 }])).toEqual({ ok: true, winner: "b", setsA: 0, setsB: 2 });
  });
  it("goes to a super tie-break in the third", () => {
    expect(matchOutcome("bo3", [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 10, b: 7 }])).toEqual({
      ok: true, winner: "a", setsA: 2, setsB: 1,
    });
  });
  it("rejects a normal set score in the deciding super tie-break", () => {
    expect(matchOutcome("bo3", [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 6, b: 3 }])).toMatchObject({ ok: false });
  });
  it("rejects a third set after 2-0", () => {
    expect(matchOutcome("bo3", [{ a: 6, b: 4 }, { a: 6, b: 3 }, { a: 10, b: 2 }])).toMatchObject({ ok: false });
  });
  it("rejects an unfinished match", () => {
    expect(matchOutcome("bo3", [{ a: 6, b: 4 }])).toMatchObject({ ok: false, error: "incomplete" });
  });
});

describe("walkoverSets", () => {
  it("gives 6-0 per needed set to the side that showed up", () => {
    expect(walkoverSets("oneSet", "b")).toEqual([{ a: 0, b: 6 }]);
    expect(walkoverSets("bo3", "a")).toEqual([{ a: 6, b: 0 }, { a: 6, b: 0 }]);
  });
});
