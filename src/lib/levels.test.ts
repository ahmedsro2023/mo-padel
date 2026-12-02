import { describe, expect, it } from "vitest";
import { inRange, levelGroup } from "./levels";

describe("levelGroup", () => {
  it.each([[0, 0], [0.9, 0], [1, 1], [2.95, 3], [3.4, 3], [4.9, 4], [5, 5], [7, 5], [9, 5], [-1, 0]])(
    "%s → group %s", (r, g) => expect(levelGroup(r)).toBe(g));
});

describe("inRange", () => {
  it("is inclusive and float-safe", () => {
    expect(inRange(3.9, 3.0, 3.9)).toBe(true);
    expect(inRange(0.1 + 0.2, 0.3, 1)).toBe(true);
    expect(inRange(2.9, 3.0, 3.9)).toBe(false);
  });
});
