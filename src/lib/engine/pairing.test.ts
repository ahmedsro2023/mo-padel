import { describe, expect, it } from "vitest";
import { assignSides, suggestPartners } from "./pairing";

const P = (id: string, rating: number, side: "right" | "left" | "both") => ({ id, rating, side });

describe("assignSides", () => {
  it("puts each player on their preferred side", () => {
    expect(assignSides(P("a", 3, "left"), P("b", 3, "right"))).toEqual({ right: "b", left: "a", clash: false });
  });
  it("lets a both-sides player fill the gap", () => {
    expect(assignSides(P("a", 3, "both"), P("b", 3, "right"))).toEqual({ right: "b", left: "a", clash: false });
  });
  it("flags a clash but still returns a team", () => {
    expect(assignSides(P("a", 3, "right"), P("b", 3, "right"))).toEqual({ right: "a", left: "b", clash: true });
  });
});

describe("suggestPartners", () => {
  const me = P("me", 3.4, "right");
  const pool = [P("x", 3.4, "right"), P("y", 3.0, "left"), P("z", 3.6, "left"), P("w", 4.5, "both")];

  it("ranks complementary side first, then closest rating", () => {
    expect(suggestPartners(me, pool).map(p => p.id)).toEqual(["z", "y", "w", "x"]);
  });

  it("drops partners over the team cap", () => {
    expect(suggestPartners(me, pool, 6.9).map(p => p.id)).toEqual(["y", "x"]);
  });

  it("treats a sum equal to the cap as allowed despite float error", () => {
    expect(suggestPartners(me, pool, 7.0).map(p => p.id)).toContain("z");
  });

  it("never suggests the player themself", () => {
    expect(suggestPartners(me, [me, ...pool]).some(p => p.id === "me")).toBe(false);
  });
});
