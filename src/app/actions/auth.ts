"use server";

import { revalidatePath } from "next/cache";
import { upsertProfile } from "@/lib/apply/service";
import { deleteOtp, getOtp, playerByPhone, saveOtp } from "@/lib/db/repo";
import { writePlayers } from "@/lib/db/uow";
import { checkOtp, issueOtp } from "@/lib/auth/otp";
import { currentPlayer, endSession, markPhoneVerified, startSession, verifiedPhone } from "@/lib/auth/current";
import { exposeDevCode, sendLoginCode } from "@/lib/auth/sender";
import { normalizePhone, profileSchema } from "@/lib/validation";

export type RequestCodeResult =
  | { ok: true; phone: string; devCode?: string }
  | { ok: false; error: "phone_invalid" | "cooldown"; retryInSec?: number };

export async function requestCode(rawPhone: string): Promise<RequestCodeResult> {
  const phone = normalizePhone(rawPhone);
  if (!phone) return { ok: false, error: "phone_invalid" };
  const r = issueOtp(phone, Date.now(), await getOtp(phone));
  if (!r.ok) return { ok: false, error: "cooldown", retryInSec: Math.ceil(r.retryInMs / 1000) };
  await saveOtp(r.record);
  await sendLoginCode(phone, r.code);
  return { ok: true, phone, ...(exposeDevCode() ? { devCode: r.code } : {}) };
}

export type ProfileDraft = { name: string; rating: number; side: "right" | "left" | "both" };
export type VerifyResult =
  | { ok: true; done: true; me: ProfileDraft }
  | { ok: true; done: false; prefill?: ProfileDraft }
  | { ok: false; error: "wrong" | "expired" | "locked" | "missing"; attemptsLeft?: number };

/** Known, claimed player → logged in. New phone or shadow account → profile step next. */
export async function verifyCode(phone: string, code: string): Promise<VerifyResult> {
  const rec = await getOtp(phone);
  const r = checkOtp(rec, phone, code.trim(), Date.now());
  if (!r.ok) {
    if (r.error === "wrong" && rec) await saveOtp({ ...rec, attempts: rec.attempts + 1 });
    return r.error === "wrong" ? { ok: false, error: "wrong", attemptsLeft: r.attemptsLeft } : { ok: false, error: r.error };
  }
  await deleteOtp(phone);
  const p = await playerByPhone(phone);
  if (p?.claimedAt) {
    await startSession(p.id);
    revalidatePath("/", "layout");
    return { ok: true, done: true, me: { name: p.name, rating: p.rating, side: p.side } };
  }
  await markPhoneVerified(phone);
  return { ok: true, done: false, prefill: p ? { name: p.name, rating: p.rating, side: p.side } : undefined };
}

export type SaveProfileResult = { ok: true; me: ProfileDraft } | { ok: false; error: "not_verified" | "invalid"; field?: string };

export async function saveProfile(input: ProfileDraft): Promise<SaveProfileResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const me = await currentPlayer();
  const phone = me?.phone ?? (await verifiedPhone());
  if (!phone) return { ok: false, error: "not_verified" };
  const p = await writePlayers({ phones: [phone] }, st => upsertProfile(st, phone, parsed.data, { claim: true }));
  await startSession(p.id);
  revalidatePath("/", "layout");
  return { ok: true, me: { name: p.name, rating: p.rating, side: p.side } };
}

export async function logout() {
  await endSession();
  revalidatePath("/", "layout");
}
