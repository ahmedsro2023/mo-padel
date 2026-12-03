import { eq } from "drizzle-orm";
import type { Player } from "@/lib/apply/store";
import type { OtpRecord } from "@/lib/auth/otp";
import { getDb } from "./client";
import { toPlayer } from "./rows";
import * as s from "./schema";

/** Small single-table reads and writes that don't need the unit of work. */

export async function playerById(id: string): Promise<Player | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select().from(s.players).where(eq(s.players.id, id));
  return r ? toPlayer(r) : null;
}

export async function playerByPhone(phone: string): Promise<Player | null> {
  const db = await getDb();
  const [r] = await db.select().from(s.players).where(eq(s.players.phone, phone));
  return r ? toPlayer(r) : null;
}

export async function organizerOf(playerId: string) {
  const db = await getDb();
  const [r] = await db.select().from(s.organizers).where(eq(s.organizers.playerId, playerId));
  return r ? { playerId: r.playerId, club: r.club, approvedAt: r.approvedAt } : null;
}

export async function addOrganizer(playerId: string, club: string) {
  const db = await getDb();
  await db.insert(s.organizers).values({ playerId, club, approvedAt: new Date() }).onConflictDoNothing();
}

export async function getOtp(phone: string): Promise<OtpRecord | undefined> {
  const db = await getDb();
  const [r] = await db.select().from(s.otpCodes).where(eq(s.otpCodes.phone, phone));
  return r ? { phone: r.phone, codeHash: r.codeHash, sentAt: r.sentAt.getTime(), expiresAt: r.expiresAt.getTime(), attempts: r.attempts } : undefined;
}

export async function saveOtp(o: OtpRecord) {
  const db = await getDb();
  const row = { phone: o.phone, codeHash: o.codeHash, sentAt: new Date(o.sentAt), expiresAt: new Date(o.expiresAt), attempts: o.attempts };
  await db.insert(s.otpCodes).values(row).onConflictDoUpdate({ target: s.otpCodes.phone, set: row });
}

export async function deleteOtp(phone: string) {
  const db = await getDb();
  await db.delete(s.otpCodes).where(eq(s.otpCodes.phone, phone));
}
