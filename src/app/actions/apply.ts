"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { applicationWarnings, type Warning } from "@/lib/apply/rules";
import { acceptInvite, apply, withdraw, type ApplyError, type InviteError, invitePartner } from "@/lib/apply/service";
import { currentPlayer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { playerByPhone } from "@/lib/db/repo";
import { toApplyTournament } from "@/lib/db/rows";
import * as s from "@/lib/db/schema";
import { writeTournament } from "@/lib/db/uow";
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
  /** competition: the player ticked "I agree to the rules" */
  agreedRules?: boolean;
}

async function tournamentRow(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, id));
  return t ?? null;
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
  const p = await playerByPhone(phone);
  return p ? { ok: true, found: true, name: p.name, rating: p.rating, side: p.side } : { ok: true, found: false };
}

export async function previewApply(d: ApplyDraft): Promise<Warning[]> {
  const me = await currentPlayer();
  const t = await tournamentRow(d.tournamentId);
  if (!me || !t || t.playType === "social") return [];
  let partner = null;
  if (d.mode === "phone" && d.partnerPhone) {
    const phone = normalizePhone(d.partnerPhone);
    const found = phone ? await playerByPhone(phone) : null;
    partner = found ?? (d.partner ? { id: "new", ...d.partner } : null);
  }
  return applicationWarnings(me, partner, toApplyTournament(t));
}

export type SubmitResult =
  | { ok: true; inviteUrl: string | null }
  | { ok: false; error: ApplyError | "login" | "phone_invalid" | "invalid" };

export async function submitApply(d: ApplyDraft): Promise<SubmitResult> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const t = await tournamentRow(d.tournamentId);
  if (!t || t.example) return { ok: false, error: "not_open" };
  const channelKey = d.channelKey ? d.channelKey.slice(0, 40) : null;
  const agreedRules = d.agreedRules === true;

  let r;
  if (d.mode === "phone") {
    const phone = d.partnerPhone ? normalizePhone(d.partnerPhone) : null;
    if (!phone) return { ok: false, error: "phone_invalid" };
    const partner = d.partner ? profileSchema.safeParse(d.partner) : null;
    if (partner && !partner.success) return { ok: false, error: "invalid" };
    r = await writeTournament(t.id, { players: [me.id], phones: [phone] },
      st => apply(st, me.id, { tournamentId: t.id, mode: "phone", partnerPhone: phone, partner: partner?.data, channelKey, agreedRules }));
  } else {
    const mode = d.mode;
    r = await writeTournament(t.id, { players: [me.id] }, st => apply(st, me.id, { tournamentId: t.id, mode, channelKey, agreedRules }));
  }
  if (!r) return { ok: false, error: "not_open" };
  if (!r.ok) return r;
  revalidatePath(`/t/${t.slug}`);
  revalidatePath("/me");
  return { ok: true, inviteUrl: r.inviteToken ? inviteUrl(t.slug, r.inviteToken) : null };
}

/** A competitor without a partner asks for a fresh invite link. */
export async function invitePartnerAction(tournamentId: string): Promise<{ ok: true; inviteUrl: string } | { ok: false; error: string }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const t = await tournamentRow(tournamentId);
  if (!t || t.example) return { ok: false, error: "locked" };
  const r = await writeTournament(t.id, { players: [me.id] }, st => invitePartner(st, me.id, t.id));
  if (!r) return { ok: false, error: "locked" };
  if (!r.ok) return r;
  revalidatePath(`/t/${t.slug}`);
  return { ok: true, inviteUrl: inviteUrl(t.slug, r.inviteToken) };
}

export async function withdrawAction(tournamentId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" as const };
  const t = await tournamentRow(tournamentId);
  if (!t) return { ok: false as const, error: "not_applied" as const };
  const r = await writeTournament(t.id, { players: [me.id] }, st => withdraw(st, me.id, t.id));
  revalidatePath(`/t/${t.slug}`);
  revalidatePath("/me");
  return r ?? { ok: false as const, error: "not_applied" as const };
}

export async function acceptInviteAction(token: string, agreedRules = false): Promise<{ ok: true; slug: string } | { ok: false; error: InviteError | "login" }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const db = await getDb();
  const [inv] = await db.select({ tournamentId: s.invites.tournamentId, slug: s.tournaments.slug }).from(s.invites)
    .innerJoin(s.tournaments, eq(s.tournaments.id, s.invites.tournamentId)).where(eq(s.invites.token, token));
  if (!inv) return { ok: false, error: "invalid" };
  const r = await writeTournament(inv.tournamentId, { players: [me.id] }, st => acceptInvite(st, me.id, token, agreedRules === true));
  if (!r) return { ok: false, error: "invalid" };
  if (!r.ok) return r;
  revalidatePath(`/t/${inv.slug}`);
  revalidatePath("/me");
  return { ok: true, slug: inv.slug };
}
