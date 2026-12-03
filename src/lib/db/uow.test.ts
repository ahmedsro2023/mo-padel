import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { acceptInvite, apply, myStatus, upsertProfile, withdraw } from "@/lib/apply/service";
import { holdSeat, joinMatch } from "@/lib/matches/service";
import { openPglite, type DB } from "./client";
import * as s from "./schema";
import { seedDemoIfEmpty } from "./seed-demo";
import { matchIdForHold, readMatches, readTournament, writeMatch, writePlayers, writeTournament } from "./uow";

const NIGHT = "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a2"; // Meydan Friday Night: league, auto, 2.0–2.9, 3 offline + 2 teams of 8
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
    expect(teams.filter(t => t.status === "in")).toHaveLength(7);
    const pending = await db.select().from(s.entries).where(eq(s.entries.status, "pending"));
    expect(pending.length).toBeGreaterThanOrEqual(4);
    const ms = await readMatches(undefined, [], db);
    expect(ms.matches.size).toBe(6);
  });
});

describe("apply flow persisted through the unit of work", () => {
  it("applies with an invite link, the partner accepts, and the team is saved", async () => {
    const a = await signUp("+201555000001", "Alpha", 2.5);
    const r = await writeTournament(NIGHT, { players: [a.id] }, st => apply(st, a.id, { tournamentId: NIGHT, mode: "invite" }), db);
    if (!r?.ok || !r.inviteToken) throw new Error("apply failed");

    const b = await signUp("+201555000002", "Bravo", 2.4, "left");
    const acc = await writeTournament(NIGHT, { players: [b.id] }, st => acceptInvite(st, b.id, r.inviteToken!), db);
    expect(acc).toMatchObject({ ok: true });

    const status = await readTournament(NIGHT, { players: [a.id] }, st => myStatus(st, a.id, NIGHT), db);
    expect(status).toMatchObject({ entryStatus: "approved", partner: { name: "Bravo" }, team: { status: "in" } });
    const log = await db.select().from(s.activityLog).where(eq(s.activityLog.tournamentId, NIGHT));
    expect(log.map(l => l.action)).toEqual(expect.arrayContaining(["application.created", "invite.accepted", "team.formed"]));
  });

  it("puts the team past capacity on the waitlist and promotes it on withdrawal", async () => {
    // 6 offline + 1 formed above = 7 of 8
    const c = await signUp("+201555000003", "Charlie", 2.5);
    await signUp("+201555000004", "Delta", 2.5, "left");
    await writeTournament(NIGHT, { players: [c.id], phones: ["+201555000004"] }, st => apply(st, c.id, { tournamentId: NIGHT, mode: "phone", partnerPhone: "+201555000004" }), db);
    const e = await signUp("+201555000005", "Echo", 2.5);
    await signUp("+201555000006", "Foxtrot", 2.5, "left");
    await writeTournament(NIGHT, { players: [e.id], phones: ["+201555000006"] }, st => apply(st, e.id, { tournamentId: NIGHT, mode: "phone", partnerPhone: "+201555000006" }), db);
    expect((await readTournament(NIGHT, { players: [e.id] }, st => myStatus(st, e.id, NIGHT), db))?.team?.status).toBe("waitlist");

    await writeTournament(NIGHT, { players: [c.id] }, st => withdraw(st, c.id, NIGHT), db);
    expect((await readTournament(NIGHT, { players: [e.id] }, st => myStatus(st, e.id, NIGHT), db))?.team?.status).toBe("in");
  });
});

describe("open matches persisted", () => {
  it("joins with a smart seat and stores a hold that can be found by its token", async () => {
    const me = await signUp("+201555000010", "Hotel", 4.5, "left");
    const ms = await readMatches(undefined, [], db);
    const maadi = [...ms.matches.values()].find(m => m.venue.startsWith("Azizi Beach Oasis"))!;
    const j = await writeMatch(maadi.id, [me.id], m => joinMatch(m, me.id, maadi.id), db);
    expect(j).toMatchObject({ ok: true });
    const h = await writeMatch(maadi.id, [me.id], m => holdSeat(m, me.id, maadi.id), db);
    if (!h.ok) throw new Error(h.error);
    expect(await matchIdForHold(h.token, db)).toBe(maadi.id);
    const again = await readMatches(undefined, [], db);
    expect(again.matches.get(maadi.id)!.seats[h.seat]).toMatchObject({ kind: "hold", byId: me.id });
  });
});
