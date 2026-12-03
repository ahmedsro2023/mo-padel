import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { acceptInvite, apply, myStatus, upsertProfile, withdraw } from "@/lib/apply/service";
import { createMatch, holdSeat, joinMatch } from "@/lib/matches/service";
import { openPglite, type DB } from "./client";
import * as s from "./schema";
import { exampleCounts, insertExamples, removeExamples, seedDemoIfEmpty } from "./seed-demo";
import { matchIdForHold, readMatches, readTournament, writeMatch, writePlayers, writeTournament } from "./uow";

const NIGHT = "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a3"; // Azizi Venice Ladies Open: competition with rules, auto, 1.0–2.9, cap 12
const T_MEYDAN = "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a2"; // Meydan Friday Night: social
let db: DB;

beforeAll(async () => {
  db = await openPglite();
  await seedDemoIfEmpty(db);
}, 60_000);

const signUp = (phone: string, name: string, rating: number, side: "right" | "left" = "right") =>
  writePlayers({ phones: [phone] }, st => upsertProfile(st, phone, { name, rating, side }, { claim: true }), db);

describe("demo data in a real Postgres", () => {
  it("is loaded once, with confirmed teams and waiting requests", async () => {
    await seedDemoIfEmpty(db); // second call does nothing
    const ts = await db.select().from(s.tournaments);
    expect(ts).toHaveLength(6);
    const teams = await db.select().from(s.teams);
    expect(teams.filter(t => t.status === "in")).toHaveLength(5);
    // the social night has players who came alone, no teams
    const social = await db.select().from(s.entries).where(eq(s.entries.tournamentId, T_MEYDAN));
    expect(social).toHaveLength(4);
    expect(social.every(e => e.status === "approved")).toBe(true);
    expect(await db.select().from(s.venues)).toHaveLength(6);
    const pending = await db.select().from(s.entries).where(eq(s.entries.status, "pending"));
    expect(pending.length).toBeGreaterThanOrEqual(4);
    const ms = await readMatches(undefined, [], db);
    expect(ms.matches.size).toBe(6);
  });
});

describe("apply flow persisted through the unit of work", () => {
  it("applies with an invite link, the partner accepts, and the team is saved", async () => {
    const a = await signUp("+201555000001", "Alpha", 2.5);
    const r = await writeTournament(NIGHT, { players: [a.id] }, st => apply(st, a.id, { tournamentId: NIGHT, mode: "invite", agreedRules: true }), db);
    if (!r?.ok || !r.inviteToken) throw new Error("apply failed");

    const b = await signUp("+201555000002", "Bravo", 2.4, "left");
    const acc = await writeTournament(NIGHT, { players: [b.id] }, st => acceptInvite(st, b.id, r.inviteToken!, true), db);
    expect(acc).toMatchObject({ ok: true });

    const status = await readTournament(NIGHT, { players: [a.id] }, st => myStatus(st, a.id, NIGHT), db);
    expect(status).toMatchObject({ entryStatus: "approved", partner: { name: "Bravo" }, team: { status: "in" } });
    const log = await db.select().from(s.activityLog).where(eq(s.activityLog.tournamentId, NIGHT));
    expect(log.map(l => l.action)).toEqual(expect.arrayContaining(["application.created", "invite.accepted", "team.formed"]));
  });

  it("puts the team past capacity on the waitlist and promotes it on withdrawal", async () => {
    // fill the tournament to capacity first, whatever the example data holds
    const pair = async (n: number) => {
      const a = await signUp(`+97150555${String(n).padStart(4, "0")}`, `P${n}`, 2.5);
      const b = `+97150556${String(n).padStart(4, "0")}`;
      await signUp(b, `Q${n}`, 2.5, "left");
      await writeTournament(NIGHT, { players: [a.id], phones: [b] }, st => apply(st, a.id, { tournamentId: NIGHT, mode: "phone", partnerPhone: b, agreedRules: true }), db);
      return a;
    };
    const [{ capacity, offlineTeams }] = await db.select({ capacity: s.tournaments.capacity, offlineTeams: s.tournaments.offlineTeams })
      .from(s.tournaments).where(eq(s.tournaments.id, NIGHT));
    const inNow = (await db.select().from(s.teams).where(eq(s.teams.tournamentId, NIGHT))).filter(t => t.status === "in").length;
    let c = await pair(1);
    for (let n = 2; n <= capacity - offlineTeams - inNow; n++) c = await pair(n);
    const e = await signUp("+201555000005", "Echo", 2.5);
    await signUp("+201555000006", "Foxtrot", 2.5, "left");
    await writeTournament(NIGHT, { players: [e.id], phones: ["+201555000006"] }, st => apply(st, e.id, { tournamentId: NIGHT, mode: "phone", partnerPhone: "+201555000006", agreedRules: true }), db);
    expect((await readTournament(NIGHT, { players: [e.id] }, st => myStatus(st, e.id, NIGHT), db))?.team?.status).toBe("waitlist");

    await writeTournament(NIGHT, { players: [c.id] }, st => withdraw(st, c.id, NIGHT), db);
    expect((await readTournament(NIGHT, { players: [e.id] }, st => myStatus(st, e.id, NIGHT), db))?.team?.status).toBe("in");
  });
});

describe("social play persisted", () => {
  it("lets any level in alone, at once, and refuses teams", async () => {
    const low = await signUp("+971507770001", "Newbie", 0.5);
    const r = await writeTournament(T_MEYDAN, { players: [low.id] }, st => apply(st, low.id, { tournamentId: T_MEYDAN, mode: "solo" }), db);
    expect(r).toMatchObject({ ok: true });
    expect(await readTournament(T_MEYDAN, { players: [low.id] }, st => myStatus(st, low.id, T_MEYDAN), db))
      .toMatchObject({ entryStatus: "approved", mode: "solo" });
    const b = await signUp("+971507770002", "Pair", 3);
    expect(await writeTournament(T_MEYDAN, { players: [b.id] }, st => apply(st, b.id, { tournamentId: T_MEYDAN, mode: "invite" }), db))
      .toEqual({ ok: false, error: "social_solo_only" });
  });
});

describe("open matches persisted", () => {
  it("creates a match, joins with a smart seat and stores a hold that can be found by its token", async () => {
    const host = await signUp("+971507770001", "Host", 3.5, "right");
    const made = await writeMatch(null, [host.id], m => createMatch(m, host.id, {
      venue: "Test court", court: "1", startsAt: new Date(Date.now() + 86_400_000), levelMin: 3, levelMax: 3.9, note: "", join: true,
    }), db);
    if (!made.ok) throw new Error(made.error);
    const maadi = made.match;
    const me = await signUp("+971507770002", "Hotel", 3.5, "right");
    const j = await writeMatch(maadi.id, [me.id], m => joinMatch(m, me.id, maadi.id), db);
    expect(j).toMatchObject({ ok: true, seat: "bRight" });
    const h = await writeMatch(maadi.id, [me.id], m => holdSeat(m, me.id, maadi.id), db);
    if (!h.ok) throw new Error(h.error);
    expect(await matchIdForHold(h.token, db)).toBe(maadi.id);
    const again = await readMatches(undefined, [], db);
    expect(again.matches.get(maadi.id)!.seats[h.seat]).toMatchObject({ kind: "hold", byId: me.id });
  });
});

describe("examples", () => {
  it("removes every example and its players, keeps real data, and loads them again on request", async () => {
    const real = await signUp("+971509990001", "Real Player", 3.0);
    const before = await exampleCounts(db);
    expect(before.tournaments).toBe(6);
    await removeExamples(db);
    expect(await exampleCounts(db)).toEqual({ tournaments: 0, matches: 0, players: 0 });
    expect((await db.select().from(s.players).where(eq(s.players.id, real.id)))).toHaveLength(1);
    // the organizer account survives, so loading again doesn't need a new password
    expect(await db.select().from(s.organizers)).toHaveLength(1);
    await seedDemoIfEmpty(db); // an organizer exists: removed examples stay removed
    expect((await exampleCounts(db)).tournaments).toBe(0);
    expect(await insertExamples(db)).toBe(true);
    expect(await insertExamples(db)).toBe(false);
    expect((await exampleCounts(db)).tournaments).toBe(6);
  });
});
