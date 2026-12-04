"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changePassword, isAdmin, logIn, resetPassword, signUp, updateProfile,
  type ProfileError, type ProfileUpdate, type SignUpError, type SignUpInput } from "@/lib/auth/accounts";
import { currentPlayer, endSession, startSession } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export type ProfileDraft = { name: string; rating: number; side: "right" | "left" | "both" };
const draft = (p: { name: string; rating: number; side: ProfileDraft["side"] }): ProfileDraft => ({ name: p.name, rating: p.rating, side: p.side });
const slow = () => new Promise(r => setTimeout(r, 800));

export type SignUpResult = { ok: true; me: ProfileDraft } | { ok: false; error: SignUpError };

/** One page: name, side, level, mobile, optional email, password. Logged in straight away. */
export async function signUpAction(input: SignUpInput): Promise<SignUpResult> {
  const db = await getDb();
  const r = await signUp(db, input);
  if (!r.ok) return r;
  await startSession(r.playerId);
  revalidatePath("/", "layout");
  const me = (await currentPlayer())!;
  return { ok: true, me: draft(me) };
}

export type LogInResult = { ok: true; me: ProfileDraft; organizer: boolean } | { ok: false; error: "wrong" | "no_password" };

/** Mobile number or email + password, for players and organizers alike. Failures wait a moment. */
export async function logInAction(identifier: string, password: string): Promise<LogInResult> {
  const db = await getDb();
  const r = await logIn(db, identifier, password);
  if (!r.ok) { await slow(); return r; }
  await startSession(r.playerId);
  revalidatePath("/", "layout");
  return { ok: true, me: draft(r.player), organizer: r.organizer };
}

/** Leaves straight for the home page, so the page you were on (the console, your profile) isn't rendered again first. */
export async function logout() {
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateProfileAction(input: ProfileUpdate): Promise<{ ok: true } | { ok: false; error: ProfileError | "login" }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const r = await updateProfile(await getDb(), me.id, input);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function changePasswordAction(current: string, next: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" as const };
  const r = await changePassword(await getDb(), me.id, current, next);
  if (!r.ok && r.error === "wrong") await slow();
  return r;
}

/** Profile photo, resized in the browser first (JPEG or WebP, checked by its first bytes). */
export async function setPhotoAction(form: FormData): Promise<{ ok: true; url: string } | { ok: false; error: "login" | "photo" }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0 || file.size > 600_000) return { ok: false, error: "photo" };
  const data = Buffer.from(await file.arrayBuffer());
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const webp = data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP";
  if (!jpeg && !webp) return { ok: false, error: "photo" };
  const db = await getDb();
  const [p] = await db.insert(s.playerPhotos).values({ playerId: me.id, mime: jpeg ? "image/jpeg" : "image/webp", data })
    .returning({ id: s.playerPhotos.id });
  await db.update(s.players).set({ photoId: p!.id }).where(eq(s.players.id, me.id));
  revalidatePath("/", "layout");
  return { ok: true, url: `/api/player-photo/${p!.id}` };
}

/** Admin only: a temporary password for a player who forgot theirs. */
export async function adminResetAction(phone: string) {
  const me = await currentPlayer();
  const db = await getDb();
  if (!me || !(await isAdmin(db, me.id))) return { ok: false as const, error: "forbidden" as const };
  return resetPassword(db, phone);
}
