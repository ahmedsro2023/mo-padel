import { describe, expect, it } from "vitest";
import {
  bestSeat, emptyMatch, joinCheck, openSeats, partnerSeat, placeholderRating, predictA, winChance, type MatchState, type SeatPlayer,
} from "./engine";

const NOW = new Date("2026-12-03T12:00:00Z");
const P = (id: string, rating: number, side: SeatPlayer["side"] = "right"): SeatPlayer => ({ id, rating, side });
const base = (): MatchState => emptyMatch({ levelMin: 3.0, levelMax: 3.9, startsAt: new Date("2026-12-03T18:00:00Z") });

describe("winChance", () => {
  it("is 50% for equal teams", () => {
    expect(winChance([3.5, 3.5], [3.5, 3.5])).toBeCloseTo(0.5);
  });
  it("favours the stronger pair and is symmetric", () => {
    const p = winChance([3.9, 3.7], [3.1, 3.2]);
    expect(p).toBeGreaterThan(0.7);
    expect(winChance([3.1, 3.2], [3.9, 3.7])).toBeCloseTo(1 - p);
  });
});

describe("predictA", () => {
  it("fills open seats with the band midpoint", () => {
    const m = base();
    expect(placeholderRating(m)).toBeCloseTo(3.45);
    expect(predictA(m, NOW)).toBeCloseTo(0.5);
    m.seats.aRight = { kind: "player", player: P("x", 3.9) };
    expect(predictA(m, NOW)).toBeGreaterThan(0.5);
  });
});

describe("bestSeat", () => {
  it("puts a right-side player on a right seat", () => {
    const r = bestSeat(base(), P("me", 3.4, "right"), NOW);
    expect(r?.seat).toMatch(/Right$/);
    expect(r?.clash).toBe(false);
  });

  it("chooses the seat that makes the game most even", () => {
    const m = base();
    m.seats.aRight = { kind: "player", player: P("strong", 3.9, "right") };
    m.seats.bRight = { kind: "player", player: P("weak", 3.0, "right") };
    // a strong left player belongs with the weak team
    expect(bestSeat(m, P("me", 3.8, "left"), NOW)?.seat).toBe("bLeft");
    // a weak left player belongs with the strong team
    expect(bestSeat(m, P("me2", 3.0, "left"), NOW)?.seat).toBe("aLeft");
  });

  it("lets a both-sides player take any seat", () => {
    const m = base();
    m.seats.aRight = { kind: "player", player: P("a", 3.5) };
    m.seats.bRight = { kind: "player", player: P("b", 3.5) };
    m.seats.aLeft = { kind: "player", player: P("c", 3.5, "left") };
    expect(bestSeat(m, P("me", 3.5, "both"), NOW)?.seat).toBe("bLeft");
  });

  it("falls back to the other side with a clash flag when my side is taken", () => {
    const m = base();
    m.seats.aRight = { kind: "player", player: P("a", 3.5) };
    m.seats.bRight = { kind: "player", player: P("b", 3.5) };
    expect(bestSeat(m, P("me", 3.5, "right"), NOW)).toMatchObject({ clash: true });
  });

  it("returns null when the match is full", () => {
    const m = base();
    for (const [k, id] of [["aRight", "a"], ["aLeft", "b"], ["bRight", "c"], ["bLeft", "d"]] as const) {
      m.seats[k] = { kind: "player", player: P(id, 3.5) };
    }
    expect(bestSeat(m, P("me", 3.5), NOW)).toBeNull();
  });
});

describe("holds", () => {
  it("treats an expired hold as open and a live hold as taken", () => {
    const m = base();
    m.seats.aLeft = { kind: "hold", byId: "x", token: "t", expiresAt: new Date(NOW.getTime() + 60_000) };
    expect(openSeats(m, NOW)).not.toContain("aLeft");
    expect(openSeats(m, new Date(NOW.getTime() + 61_000))).toContain("aLeft");
  });

  it("maps each seat to its partner seat", () => {
    expect(partnerSeat("aRight")).toBe("aLeft");
    expect(partnerSeat("bLeft")).toBe("bRight");
  });
});

describe("joinCheck", () => {
  it("blocks players outside the band, already in, full or after the start", () => {
    const m = base();
    expect(joinCheck(m, P("low", 2.5), NOW)).toBe("out_of_band");
    m.seats.aRight = { kind: "player", player: P("me", 3.5) };
    expect(joinCheck(m, P("me", 3.5), NOW)).toBe("already_in");
    expect(joinCheck(m, P("new", 3.5), new Date("2026-12-03T18:01:00Z"))).toBe("started");
    expect(joinCheck(m, P("new", 3.5), NOW)).toBeNull();
  });

  it("allows any level in an open-level match", () => {
    const m = emptyMatch({ levelMin: 0, levelMax: 7, startsAt: new Date("2026-12-03T18:00:00Z") });
    expect(joinCheck(m, P("x", 1.2), NOW)).toBeNull();
  });
});
