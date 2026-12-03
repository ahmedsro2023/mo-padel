import { describe, expect, it } from "vitest";
import { applySchema, createTournamentSchema, normalizePhone, suggestFormat } from "./index";

describe("normalizePhone", () => {
  it.each([
    ["0501234567", "+971501234567"],
    ["050 123 4567", "+971501234567"],
    ["501234567", "+971501234567"],
    ["+971551234567", "+971551234567"],
    ["00971561234567", "+971561234567"],
    ["971581234567", "+971581234567"],
    ["٠٥٢١٢٣٤٥٦٧", "+971521234567"],
  ])("%s → %s", (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(["0511234567", "0591234567", "050123456", "05012345678", "01001234567", ""])("rejects %s", input =>
    expect(normalizePhone(input)).toBeNull());
});

describe("createTournamentSchema", () => {
  const base = {
    name: "كأس الشيخ زايد", slug: "cup-sheikh-zayed-dec", startsAt: "2026-12-10T19:00:00+02:00",
    venue: "نادي الشيخ زايد", levelMin: 3, levelMax: 3.9, capacity: 16, format: "groups_knockout",
  };
  it("accepts a valid tournament and fills defaults", () => {
    const r = createTournamentSchema.parse(base);
    expect(r).toMatchObject({ matchFormat: "oneSet", approvalMode: "auto", teamCap: null });
  });
  it("rejects an inverted level range", () => {
    expect(createTournamentSchema.safeParse({ ...base, levelMin: 4, levelMax: 3 }).success).toBe(false);
  });
  it("rejects a reserved slug", () => {
    expect(createTournamentSchema.safeParse({ ...base, slug: "admin" }).success).toBe(false);
  });
});

describe("applySchema", () => {
  const tid = "7f2b4c1e-8f3a-4c55-9b1e-2a6d5c4b3a21";
  it("normalises the partner phone", () => {
    const r = applySchema.parse({ mode: "phone", tournamentId: tid, partnerPhone: "0501234567" });
    expect(r.mode === "phone" && r.partnerPhone).toBe("+971501234567");
  });
  it("rejects a bad partner phone", () => {
    expect(applySchema.safeParse({ mode: "phone", tournamentId: tid, partnerPhone: "123" }).success).toBe(false);
  });
});

describe("suggestFormat", () => {
  it("maps capacity to a format", () => {
    expect([8, 16, 32].map(suggestFormat)).toEqual(["league", "groups_knockout", "knockout"]);
  });
});
