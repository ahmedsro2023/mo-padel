import { randomInt } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { normalizePhone, profileSchema } from "@/lib/validation";
import { hashPassword, MIN_PASSWORD, verifyPassword } from "./password";

/**
 * Player accounts: mobile number (or email) + password. One identity for players and organizers;
 * an organizer is a player with a row in `organizers`. Every function takes the database so tests
 * can run it on PGlite.
 */

const emailSchema = z.email().max(120);
const normEmail = (e: string) => e.trim().toLowerCase();

export interface SignUpInput { name: string; side: "right" | "left" | "both"; rating: number; phone: string; email?: string; password: string }
export type SignUpError = "name" | "phone_invalid" | "email_invalid" | "password_short" | "phone_taken" | "email_taken";

/**
 * New account, or the first password on a number that already exists without one (a partner added
 * them, or they joined before passwords): it becomes theirs, keeping their tournaments.
 */
export async function signUp(db: DB, input: SignUpInput): Promise<{ ok: true; playerId: string } | { ok: false; error: SignUpError }> {
  const profile = profileSchema.safeParse({ name: input.name, rating: input.rating, side: input.side });
  if (!profile.success) return { ok: false, error: "name" };
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: "phone_invalid" };
  const email = input.email?.trim() ? normEmail(input.email) : null;
  if (email && !emailSchema.safeParse(email).success) return { ok: false, error: "email_invalid" };
  if (input.password.length < MIN_PASSWORD) return { ok: false, error: "password_short" };

  const [existing] = await db.select().from(s.players).where(eq(s.players.phone, phone));
  if (existing?.passwordHash) return { ok: false, error: "phone_taken" };
  if (email) {
    const [other] = await db.select({ id: s.players.id }).from(s.players)
      .where(existing ? and(eq(s.players.email, email), ne(s.players.id, existing.id)) : eq(s.players.email, email));
    if (other) return { ok: false, error: "email_taken" };
  }
  const values = {
    ...profile.data, email, passwordHash: await hashPassword(input.password), claimedAt: new Date(),
  };
  if (existing) {
    await db.update(s.players).set(values).where(eq(s.players.id, existing.id));
    return { ok: true, playerId: existing.id };
  }
  const [row] = await db.insert(s.players).values({ phone, ...values }).returning({ id: s.players.id });
  return { ok: true, playerId: row!.id };
}

/** Log in with the mobile number or the email. The same answer for "no such account" and "wrong password". */
export async function logIn(db: DB, identifier: string, password: string): Promise<{ ok: true; playerId: string; organizer: boolean; player: typeof s.players.$inferSelect } | { ok: false; error: "wrong" | "no_password" }> {
  const id = identifier.trim();
  let row: typeof s.players.$inferSelect | undefined;
  if (id.includes("@")) [row] = await db.select().from(s.players).where(eq(s.players.email, normEmail(id)));
  else {
    const phone = normalizePhone(id);
    if (phone) [row] = await db.select().from(s.players).where(eq(s.players.phone, phone));
  }
  if (row && !row.passwordHash && row.claimedAt) return { ok: false, error: "no_password" };
  if (!row || !(await verifyPassword(password, row.passwordHash))) return { ok: false, error: "wrong" };
  const [org] = await db.select({ id: s.organizers.playerId }).from(s.organizers).where(eq(s.organizers.playerId, row.id));
  return { ok: true, playerId: row.id, organizer: !!org, player: row };
}

export interface ProfileUpdate { name: string; side: "right" | "left" | "both"; rating: number; phone: string; email?: string }
export type ProfileError = "name" | "phone_invalid" | "email_invalid" | "phone_taken" | "email_taken";

export async function updateProfile(db: DB, playerId: string, input: ProfileUpdate): Promise<{ ok: true } | { ok: false; error: ProfileError }> {
  const profile = profileSchema.safeParse({ name: input.name, rating: input.rating, side: input.side });
  if (!profile.success) return { ok: false, error: "name" };
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: "phone_invalid" };
  const email = input.email?.trim() ? normEmail(input.email) : null;
  if (email && !emailSchema.safeParse(email).success) return { ok: false, error: "email_invalid" };
  const [p] = await db.select({ id: s.players.id }).from(s.players).where(and(eq(s.players.phone, phone), ne(s.players.id, playerId)));
  if (p) return { ok: false, error: "phone_taken" };
  if (email) {
    const [e] = await db.select({ id: s.players.id }).from(s.players).where(and(eq(s.players.email, email), ne(s.players.id, playerId)));
    if (e) return { ok: false, error: "email_taken" };
  }
  await db.update(s.players).set({ ...profile.data, phone, email }).where(eq(s.players.id, playerId));
  return { ok: true };
}

export async function changePassword(db: DB, playerId: string, current: string, next: string):
  Promise<{ ok: true } | { ok: false; error: "wrong" | "short" | "same" }> {
  if (next.length < MIN_PASSWORD) return { ok: false, error: "short" };
  if (next === current) return { ok: false, error: "same" };
  const [row] = await db.select({ h: s.players.passwordHash }).from(s.players).where(eq(s.players.id, playerId));
  if (!row || !(await verifyPassword(current, row.h))) return { ok: false, error: "wrong" };
  await db.update(s.players).set({ passwordHash: await hashPassword(next) }).where(eq(s.players.id, playerId));
  return { ok: true };
}

const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
/** Admin only (checked by the caller): a new temporary password for the player with this number, shown once. */
export async function resetPassword(db: DB, rawPhone: string): Promise<{ ok: true; name: string; temp: string } | { ok: false; error: "phone_invalid" | "not_found" }> {
  const phone = normalizePhone(rawPhone);
  if (!phone) return { ok: false, error: "phone_invalid" };
  const [row] = await db.select({ id: s.players.id, name: s.players.name }).from(s.players).where(eq(s.players.phone, phone));
  if (!row) return { ok: false, error: "not_found" };
  const temp = Array.from({ length: 10 }, () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]).join("");
  await db.update(s.players).set({ passwordHash: await hashPassword(temp), claimedAt: sql`coalesce(${s.players.claimedAt}, now())` })
    .where(eq(s.players.id, row.id));
  return { ok: true, name: row.name, temp };
}

export async function isAdmin(db: DB, playerId: string) {
  const [r] = await db.select({ a: s.organizers.isAdmin }).from(s.organizers).where(eq(s.organizers.playerId, playerId));
  return !!r?.a;
}
