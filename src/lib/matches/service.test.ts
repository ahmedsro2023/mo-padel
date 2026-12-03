import { beforeEach, describe, expect, it } from "vitest";
import { upsertProfile } from "@/lib/apply/service";
import { createStore } from "@/lib/apply/store";
import { claimHold, createMatch, holdSeat, joinMatch, leaveMatch, type MatchStore } from "./service";

let s: MatchStore;
let clock = new Date("2026-12-03T12:00:00Z");
const START = "2026-12-03T19:00:00Z";

beforeEach(() => {
  clock = new Date("2026-12-03T12:00:00Z");
  let n = 0;
  s = { ...createStore({ now: () => clock, id: () => `id${++n}` }), matches: new Map() };
});
const player = (phone: string, name: string, rating: number, side: "right" | "left" | "both" = "right") =>
  upsertProfile(s as never, phone, { name, rating, side });
const newMatch = (creatorId: string, join = true) =>
  createMatch(s, creatorId, { venue: "Padel Hub", court: "2", startsAt: new Date(START), levelMin: 3, levelMax: 3.9, note: "", join });

describe("createMatch", () => {
  it("seats the creator on their side and gives the match a short code", () => {
    const a = player("+201000000001", "A", 3.5, "left");
    const r = newMatch(a.id);
    if (!r.ok) throw new Error(r.error);
    expect(r.match.code).toMatch(/^[a-z0-9]{5}$/);
    expect(r.match.seats.aLeft).toMatchObject({ kind: "player", player: { id: a.id } });
  });

  it("rejects a band that excludes the creator who wants to play", () => {
    const a = player("+201000000001", "A", 2.0);
    expect(newMatch(a.id)).toEqual({ ok: false, error: "out_of_band" });
    expect(newMatch(a.id, false).ok).toBe(true);
  });

  it("rejects a start time in the past", () => {
    const a = player("+201000000001", "A", 3.5);
    clock = new Date("2026-12-03T20:00:00Z");
    expect(newMatch(a.id)).toEqual({ ok: false, error: "past" });
  });
});

describe("joinMatch", () => {
  it("places players on the fairest seat until full", () => {
    const a = player("+201000000001", "A", 3.9, "right");
    const m = newMatch(a.id);
    if (!m.ok) throw new Error();
    const b = player("+201000000002", "B", 3.0, "right");
    expect(joinMatch(s, b.id, m.match.id)).toMatchObject({ ok: true, seat: "bRight" });
    const c = player("+201000000003", "C", 3.8, "left");
    expect(joinMatch(s, c.id, m.match.id)).toMatchObject({ ok: true, seat: "bLeft" });
    const d = player("+201000000004", "D", 3.1, "left");
    expect(joinMatch(s, d.id, m.match.id)).toMatchObject({ ok: true, seat: "aLeft" });
    const e = player("+201000000005", "E", 3.5);
    expect(joinMatch(s, e.id, m.match.id)).toEqual({ ok: false, error: "full" });
  });
});

describe("hold a seat for a friend", () => {
  it("holds the partner seat, lets a friend claim it, and refuses others", () => {
    const a = player("+201000000001", "A", 3.5, "right");
    const m = newMatch(a.id);
    if (!m.ok) throw new Error();
    const h = holdSeat(s, a.id, m.match.id);
    if (!h.ok) throw new Error(h.error);
    expect(h.seat).toBe("aLeft");

    // a stranger joining can't take the held seat
    const x = player("+201000000009", "X", 3.5, "left");
    expect(joinMatch(s, x.id, m.match.id)).toMatchObject({ ok: true });
    expect(m.match.seats.aLeft.kind).toBe("hold");

    const f = player("+201000000002", "Friend", 3.4, "left");
    expect(claimHold(s, f.id, h.token)).toMatchObject({ ok: true, seat: "aLeft" });
    expect(claimHold(s, f.id, h.token)).toEqual({ ok: false, error: "invalid" });
  });

  it("releases the seat after 30 minutes", () => {
    const a = player("+201000000001", "A", 3.5, "right");
    const m = newMatch(a.id);
    if (!m.ok) throw new Error();
    const h = holdSeat(s, a.id, m.match.id);
    if (!h.ok) throw new Error();
    clock = new Date(clock.getTime() + 31 * 60_000);
    const f = player("+201000000002", "Friend", 3.4, "left");
    expect(claimHold(s, f.id, h.token)).toEqual({ ok: false, error: "expired" });
    // both left seats are open again, so two left players both get in
    const x = player("+201000000003", "X", 3.5, "left");
    const y = player("+201000000004", "Y", 3.5, "left");
    expect(joinMatch(s, x.id, m.match.id)).toMatchObject({ ok: true });
    expect(joinMatch(s, y.id, m.match.id)).toMatchObject({ ok: true, clash: false });
    expect(m.match.seats.aLeft).toMatchObject({ kind: "player" });
  });

  it("only seated players can hold, once", () => {
    const a = player("+201000000001", "A", 3.5);
    const m = newMatch(a.id);
    if (!m.ok) throw new Error();
    const x = player("+201000000003", "X", 3.5);
    expect(holdSeat(s, x.id, m.match.id)).toEqual({ ok: false, error: "not_in" });
    holdSeat(s, a.id, m.match.id);
    expect(holdSeat(s, a.id, m.match.id)).toEqual({ ok: false, error: "partner_taken" });
  });
});

describe("leaveMatch", () => {
  it("frees my seat and drops my hold", () => {
    const a = player("+201000000001", "A", 3.5);
    const m = newMatch(a.id);
    if (!m.ok) throw new Error();
    holdSeat(s, a.id, m.match.id);
    expect(leaveMatch(s, a.id, m.match.id)).toEqual({ ok: true });
    expect(Object.values(m.match.seats).every(x => x.kind === "empty")).toBe(true);
  });
});
