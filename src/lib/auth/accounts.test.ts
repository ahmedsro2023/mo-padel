import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { openPglite, type DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { changePassword, logIn, resetPassword, signUp, updateProfile } from "./accounts";

let db: DB;
beforeAll(async () => { db = await openPglite(); }, 60_000);

const base = { name: "Sara Ali", side: "left" as const, rating: 2.4, password: "padel-2026" };

describe("accounts", () => {
  it("signs up on one page and logs in with the number or the email", async () => {
    const r = await signUp(db, { ...base, phone: "050 111 2233", email: "Sara@Example.com" });
    expect(r.ok).toBe(true);
    expect(await logIn(db, "0501112233", "padel-2026")).toMatchObject({ ok: true, organizer: false });
    expect(await logIn(db, "+971501112233", "padel-2026")).toMatchObject({ ok: true });
    expect(await logIn(db, "sara@example.com", "padel-2026")).toMatchObject({ ok: true });
    expect(await logIn(db, "0501112233", "wrong-pass")).toEqual({ ok: false, error: "wrong" });
    expect(await logIn(db, "0509999999", "padel-2026")).toEqual({ ok: false, error: "wrong" });
  });

  it("refuses a number or email that already has an account, short passwords and bad numbers", async () => {
    expect(await signUp(db, { ...base, phone: "0501112233" })).toEqual({ ok: false, error: "phone_taken" });
    expect(await signUp(db, { ...base, phone: "0502223344", email: "sara@example.com" })).toEqual({ ok: false, error: "email_taken" });
    expect(await signUp(db, { ...base, phone: "0502223344", password: "short" })).toEqual({ ok: false, error: "password_short" });
    expect(await signUp(db, { ...base, phone: "12345" })).toEqual({ ok: false, error: "phone_invalid" });
    expect(await signUp(db, { ...base, name: "S", phone: "0502223344" })).toEqual({ ok: false, error: "name" });
  });

  it("lets a partner-added number claim its account with a password", async () => {
    await db.insert(s.players).values({ phone: "+971503334455", name: "Added by partner", rating: 3, side: "both" });
    const r = await signUp(db, { ...base, name: "Omar", phone: "0503334455" });
    expect(r.ok).toBe(true);
    const [row] = await db.select().from(s.players).where(eq(s.players.phone, "+971503334455"));
    expect(row).toMatchObject({ name: "Omar", side: "left" });
    expect(row!.claimedAt).not.toBeNull();
  });

  it("asks older accounts without a password to get one from the admin", async () => {
    await db.insert(s.players).values({ phone: "+971504445566", name: "Old", rating: 3, side: "both", claimedAt: new Date() });
    expect(await logIn(db, "0504445566", "anything-1")).toEqual({ ok: false, error: "no_password" });
    const reset = await resetPassword(db, "0504445566");
    if (!reset.ok) throw new Error("reset failed");
    expect(reset.temp).toHaveLength(10);
    expect(await logIn(db, "0504445566", reset.temp)).toMatchObject({ ok: true });
  });

  it("edits the profile and the password", async () => {
    const r = await logIn(db, "0501112233", "padel-2026");
    if (!r.ok) throw new Error("login failed");
    expect(await updateProfile(db, r.playerId, { name: "Sara A.", side: "right", rating: 2.8, phone: "0503334455" }))
      .toEqual({ ok: false, error: "phone_taken" });
    expect(await updateProfile(db, r.playerId, { name: "Sara A.", side: "right", rating: 2.8, phone: "0507778899", email: "" }))
      .toEqual({ ok: true });
    expect(await logIn(db, "0507778899", "padel-2026")).toMatchObject({ ok: true });
    expect(await changePassword(db, r.playerId, "nope-nope", "new-pass-1")).toEqual({ ok: false, error: "wrong" });
    expect(await changePassword(db, r.playerId, "padel-2026", "new-pass-1")).toEqual({ ok: true });
    expect(await logIn(db, "0507778899", "new-pass-1")).toMatchObject({ ok: true });
  });
});
