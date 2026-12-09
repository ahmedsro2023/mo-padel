import { describe, expect, it } from "vitest";
import { capacity, parsePlayerLine, planNight } from "./night";
import { parseConfig, type LivePlayer } from "./social";

const seq = () => { let x = 7; return () => ((x = (x * 9301 + 49297) % 233280) / 233280); };
const players = (n: number): LivePlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, rating: 2 + (i % 5) * 0.5 }));

describe("capacity", () => {
  it("fits rounds in the window like 21:00–00:00, 15 + 2 minutes", () => {
    const c = capacity({ players: 16, courts: 4, startMin: 21 * 60, endMin: 0, matchMin: 15, gapMin: 2 });
    expect(c.fit).toBe(10);
    expect(c.matches).toBe(40);
    expect(c.perPlayer).toBe(10);
  });
  it("leaves players resting when the courts are full", () => {
    const c = capacity({ players: 10, courts: 2, startMin: 600, endMin: 700, matchMin: 20, gapMin: 5, rounds: 3 });
    expect(c.rounds).toBe(3);
    expect(c.resting).toBe(2);
    expect(c.matches).toBe(6);
  });
});

describe("planNight", () => {
  it("plans every americano round with nobody on two courts at once", () => {
    const cfg = parseConfig({ format: "americano", courts: ["1", "2"] });
    const ms = planNight(cfg, players(10), 6, seq());
    expect(new Set(ms.map(m => m.round)).size).toBe(6);
    for (let r = 1; r <= 6; r++) {
      const ids = ms.filter(m => m.round === r).flatMap(m => [...m.a, ...m.b]);
      expect(ids).toHaveLength(8);
      expect(new Set(ids).size).toBe(8);
    }
  });
  it("keeps fixed partners together and avoids repeat opponents", () => {
    const ps = players(8);
    const pairs: [string, string][] = [["p0", "p1"], ["p2", "p3"], ["p4", "p5"], ["p6", "p7"]];
    const cfg = parseConfig({ format: "league", courts: ["1", "2"], pairs });
    const ms = planNight(cfg, ps, 3, seq());
    const k = (x: readonly string[]) => [...x].sort().join("+");
    const pk = new Set(pairs.map(k));
    for (const m of ms) { expect(pk.has(k(m.a))).toBe(true); expect(pk.has(k(m.b))).toBe(true); }
    const meetings = ms.map(m => [k(m.a), k(m.b)].sort().join(" v "));
    expect(new Set(meetings).size).toBe(6);
  });
  it("makes only the first mexicano round", () => {
    const ms = planNight(parseConfig({ format: "mexicano", courts: ["1", "2"] }), players(8), 5, seq());
    expect(new Set(ms.map(m => m.round))).toEqual(new Set([1]));
  });
});

describe("parsePlayerLine", () => {
  it("reads names with words or numbers", () => {
    expect(parsePlayerLine("Ahmed Salem, Advanced")).toEqual({ name: "Ahmed Salem", rating: 4.5 });
    expect(parsePlayerLine("Layla Nasser, Low Intermediate")).toEqual({ name: "Layla Nasser", rating: 2.5 });
    expect(parsePlayerLine("Omar - 3.5")).toEqual({ name: "Omar", rating: 3.5 });
    expect(parsePlayerLine("Sara")).toEqual({ name: "Sara", rating: null });
    expect(parsePlayerLine(" ")).toBeNull();
  });
});
