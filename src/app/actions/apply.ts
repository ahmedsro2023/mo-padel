"use server";

import { revalidatePath } from "next/cache";
import { getStore } from "@/lib/apply/dev-store";
import { applicationWarnings, type Warning } from "@/lib/apply/rules";
import { acceptInvite, apply, findPlayerByPhone, withdraw, type ApplyError, type InviteError } from "@/lib/apply/service";
import { currentPlayer } from "@/lib/auth/current";
import { inviteUrl } from "@/lib/links/share";
import { normalizePhone, profileSchema } from "@/lib/validation";
import type { ProfileDraft } from "./auth";

type Mode = "solo" | "invite" | "phone";
export interface ApplyDraft {
  tournamentId: string;
  mode: Mode;
  partnerPhone?: string;
  partner?: ProfileDraft;
  channelKey?: string | null;
}

export type LookupResult =
  | { ok: true; found: true; name: string; rating: number; side: ProfileDraft["side"] }
  | { ok: true; found: false }
  | { ok: false; error: "phone_invalid" | "self" | "login" };

/** Shows the partner's name/level/side if they already have an account. */
export async function lookupPartner(rawPhone: string): Promise<LookupResult> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const phone = normalizePhone(rawPhone);
  if (!phone) return { ok: false, error: "phone_invalid" };
  if (phone === me.phone) return { ok: false, error: "self" };
  const p = findPlayerByPhone(getStore(), phone);
  return p ? { ok: true, found: true, name: p.name, rating: p.rating, side: p.side } : { ok: true, found: false };
}

export async function previewApply(d: ApplyDraft): Promise<Warning[]> {
  const me = await currentPlayer();
  const t = getStore().tournaments.get(d.tournamentId);
  if (!me || !t) return [];
  let partner = null;
  if (d.mode === "phone" && d.partnerPhone) {
    const phone = normalizePhone(d.partnerPhone);
    const found = phone ? findPlayerByPhone(getStore(), phone) : undefined;
    partner = found ?? (d.partner ? { id: "new", ...d.partner } : null);
  }
  return applicationWarnings(me, partner, t);
}

export type SubmitResult =
  | { ok: true; inviteUrl: string | null }
  | { ok: false; error: ApplyError | "login" | "phone_invalid" | "invalid" };

export async function submitApply(d: ApplyDraft): Promise<SubmitResult> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const s = getStore();
  const t = s.tournaments.get(d.tournamentId);
  if (!t) return { ok: false, error: "not_open" };
  const channelKey = d.channelKey ? d.channelKey.slice(0, 40) : null;

  let r;
  if (d.mode === "phone") {
    const phone = d.partnerPhone ? normalizePhone(d.partnerPhone) : null;
    if (!phone) return { ok: false, error: "phone_invalid" };
    const partner = d.partner ? profileSchema.safeParse(d.partner) : null;
    if (partner && !partner.success) return { ok: false, error: "invalid" };
    r = apply(s, me.id, { tournamentId: t.id, mode: "phone", partnerPhone: phone, partner: partner?.data, channelKey });
  } else {
    r = apply(s, me.id, { tournamentId: t.id, mode: d.mode, channelKey });
  }
  if (!r.ok) return r;
  revalidatePath(`/t/${t.slug}`);
  revalidatePath("/me");
  return { ok: true, inviteUrl: r.inviteToken ? inviteUrl(t.slug, r.inviteToken) : null };
}

export async function withdrawAction(tournamentId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" as const };
  const s = getStore();
  const r = withdraw(s, me.id, tournamentId);
  const t = s.tournaments.get(tournamentId);
  if (t) revalidatePath(`/t/${t.slug}`);
  revalidatePath("/me");
  return r;
}

export async function acceptInviteAction(token: string): Promise<{ ok: true; slug: string } | { ok: false; error: InviteError | "login" }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const s = getStore();
  const r = acceptInvite(s, me.id, token);
  if (!r.ok) return r;
  const slug = s.tournaments.get(r.tournamentId)!.slug;
  revalidatePath(`/t/${slug}`);
  revalidatePath("/me");
  return { ok: true, slug };
}
