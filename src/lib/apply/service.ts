import { randomInt } from "node:crypto";
import { assignSides, type PlaySide } from "@/lib/engine/pairing";
import { applicationWarnings, autoApproves, type Warning } from "./rules";
import type { ApplyTournament, Entry, EntryStatus, Player, Registration, Store, Team } from "./store";

/**
 * Apply flow on a Store. Every mutation appends its activity row in the same call
 * (the Postgres version wraps each function in one transaction).
 */

export interface Profile { name: string; rating: number; side: PlaySide }

const ACTIVE: EntryStatus[] = ["pending", "approved"];

function log(s: Store, tournamentId: string, actorId: string | null, action: string, payload: Record<string, unknown> = {}) {
  s.activity.push({
    id: s.id(), tournamentId, actorType: actorId ? "player" : "system", actorId, action, payload, createdAt: s.now(),
  });
}

const TOKEN_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const token = () => Array.from({ length: 8 }, () => TOKEN_ALPHABET[randomInt(TOKEN_ALPHABET.length)]).join("");

export const findPlayerByPhone = (s: Store, phone: string) => [...s.players.values()].find(p => p.phone === phone);

/** Create or update a player by phone. `shadow` = added by a partner; never overwrites a real profile. */
export function upsertProfile(s: Store, phone: string, p: Profile, opts: { claim?: boolean; shadow?: boolean } = {}): Player {
  const existing = findPlayerByPhone(s, phone);
  if (existing) {
    if (!opts.shadow) Object.assign(existing, { name: p.name, rating: p.rating, side: p.side });
    if (opts.claim && !existing.claimedAt) existing.claimedAt = s.now();
    return existing;
  }
  const player: Player = {
    id: s.id(), phone, name: p.name, rating: p.rating, side: p.side,
    claimedAt: opts.shadow ? null : s.now(), createdAt: s.now(),
  };
  s.players.set(player.id, player);
  return player;
}

const entriesOf = (s: Store, registrationId: string) =>
  [...s.entries.values()].filter(e => e.registrationId === registrationId);

export const activeEntry = (s: Store, tournamentId: string, playerId: string) =>
  [...s.entries.values()].find(e => e.tournamentId === tournamentId && e.playerId === playerId && ACTIVE.includes(e.status));

export const confirmedTeams = (s: Store, tournamentId: string) =>
  (s.tournaments.get(tournamentId)?.baseTeams ?? 0) +
  [...s.teams.values()].filter(t => t.tournamentId === tournamentId && t.status === "in").length;

function newRegistration(
  s: Store, tournamentId: string, type: Registration["type"], createdBy: string, channelKey: string | null = null, agreedRules = false,
) {
  const r: Registration = {
    id: s.id(), tournamentId, type, createdBy, channelKey, agreedRulesAt: agreedRules ? s.now() : null, createdAt: s.now(),
  };
  s.registrations.set(r.id, r);
  return r;
}

function newEntry(s: Store, reg: Registration, playerId: string, approved: boolean): Entry {
  const e: Entry = {
    id: s.id(), registrationId: reg.id, tournamentId: reg.tournamentId, playerId,
    status: approved ? "approved" : "pending", decidedBy: null, decidedAt: approved ? s.now() : null, createdAt: s.now(),
  };
  s.entries.set(e.id, e);
  if (approved) log(s, reg.tournamentId, null, "entry.auto_approved", { playerId });
  return e;
}

/** Form the team once both players of a team registration are approved. */
function reconcile(s: Store, reg: Registration) {
  if (reg.type !== "team") return;
  if ([...s.teams.values()].some(t => t.registrationId === reg.id)) return;
  const es = entriesOf(s, reg.id).filter(e => ACTIVE.includes(e.status));
  if (es.length !== 2 || !es.every(e => e.status === "approved")) return;
  const captainEntry = es.find(e => e.playerId === reg.createdBy) ?? es[0]!;
  const partnerEntry = es.find(e => e !== captainEntry)!;
  const a = s.players.get(captainEntry.playerId)!;
  const b = s.players.get(partnerEntry.playerId)!;
  const sides = assignSides(a, b);
  const t = s.tournaments.get(reg.tournamentId)!;
  const team: Team = {
    id: s.id(), tournamentId: reg.tournamentId, registrationId: reg.id, rightPlayerId: sides.right, leftPlayerId: sides.left,
    status: confirmedTeams(s, t.id) < t.capacity ? "in" : "waitlist", sideClash: sides.clash, createdAt: s.now(),
  };
  s.teams.set(team.id, team);
  log(s, t.id, null, team.status === "in" ? "team.formed" : "team.waitlisted", { teamId: team.id, right: sides.right, left: sides.left });
}

function removeTeamOf(s: Store, reg: Registration) {
  const team = [...s.teams.values()].find(t => t.registrationId === reg.id);
  if (!team) return;
  s.teams.delete(team.id);
  log(s, reg.tournamentId, null, "team.split", { teamId: team.id });
  if (team.status !== "in") return;
  const next = [...s.teams.values()].filter(t => t.tournamentId === reg.tournamentId && t.status === "waitlist")
    .sort((a, b) => +a.createdAt - +b.createdAt)[0];
  if (next) {
    next.status = "in";
    log(s, reg.tournamentId, null, "waitlist.promoted", { teamId: next.id });
  }
}

/** The remaining player of a broken team goes to the "no partner" pool, keeping their decision. */
function sendPartnerToPool(s: Store, reg: Registration, leavingPlayerId: string) {
  const partner = entriesOf(s, reg.id).find(e => e.playerId !== leavingPlayerId && ACTIVE.includes(e.status));
  removeTeamOf(s, reg);
  // open invites stay as they are: whoever opens one later is told the captain left
  if (!partner) return;
  const pool = newRegistration(s, reg.tournamentId, "single", partner.playerId, null, !!reg.agreedRulesAt);
  partner.registrationId = pool.id;
  log(s, reg.tournamentId, null, "entry.moved_to_pool", { playerId: partner.playerId });
}

type ApplyCommon = { tournamentId: string; channelKey?: string | null; agreedRules?: boolean };
export type ApplyInput =
  | ApplyCommon & { mode: "solo" | "invite" }
  | ApplyCommon & { mode: "phone"; partnerPhone: string; partner?: Profile };

export type ApplyError =
  | "not_open" | "already_applied" | "partner_is_self" | "partner_profile_required" | "partner_already_applied" | "no_player"
  | "social_solo_only" | "social_pairs_only" | "full" | "rules_not_agreed" | "closed" | "rejected";

export const hasRules = (t: { playType: "social" | "competition"; rules: string | null }) =>
  t.playType === "competition" && !!t.rules?.trim();

/** Social: players taking part (each one signs up alone; teams are mixed on the day). */
export const socialPlayers = (s: Store, tournamentId: string) =>
  (s.tournaments.get(tournamentId)?.baseTeams ?? 0) * 2 +
  [...s.entries.values()].filter(e => e.tournamentId === tournamentId && e.status === "approved").length;

export type ApplyResult =
  | { ok: true; registrationId: string; inviteToken: string | null; warnings: Warning[] }
  | { ok: false; error: ApplyError };

/** Sign-up deadline passed (the organizer's closing time, if set). */
export const signupClosed = (t: { closesAt?: Date | null }, now: Date) => !!t.closesAt && now > t.closesAt;

export function apply(s: Store, playerId: string, input: ApplyInput): ApplyResult {
  const t = s.tournaments.get(input.tournamentId);
  const me = s.players.get(playerId);
  if (!me) return { ok: false, error: "no_player" };
  if (!t || t.status !== "open") return { ok: false, error: "not_open" };
  if (signupClosed(t, s.now())) return { ok: false, error: "closed" };
  if (activeEntry(s, t.id, me.id)) return { ok: false, error: "already_applied" };
  // the organizer said no: don't let the same player straight back in
  if ([...s.entries.values()].some(e => e.tournamentId === t.id && e.playerId === me.id && e.status === "rejected")) return { ok: false, error: "rejected" };

  if (t.playType === "social") {
    // no rules, no levels, no approvals: everyone is in at once (capacity counts teams = 2 players each)
    const entry = t.socialEntry ?? "solo";
    if (input.mode !== "solo" && entry === "solo") return { ok: false, error: "social_solo_only" };
    if (input.mode === "solo" && entry === "pairs") return { ok: false, error: "social_pairs_only" };
    const need = input.mode === "phone" ? 2 : 1;
    if (socialPlayers(s, t.id) + need > t.capacity * 2) return { ok: false, error: "full" };
    if (input.mode !== "solo") return applyPair(s, t, me, input, false);
    const reg = newRegistration(s, t.id, "single", me.id, input.channelKey ?? null);
    newEntry(s, reg, me.id, true);
    log(s, t.id, me.id, "application.created", { mode: "social", registrationId: reg.id });
    return { ok: true, registrationId: reg.id, inviteToken: null, warnings: [] };
  }
  if (hasRules(t) && !input.agreedRules) return { ok: false, error: "rules_not_agreed" };
  return applyPair(s, t, me, input, hasRules(t));
}

/** Solo, invite-a-partner or partner-by-number sign-up. Social pairs are approved at once. */
function applyPair(s: Store, t: ApplyTournament, me: Player, input: ApplyInput, agreed: boolean): ApplyResult {
  const social = t.playType === "social";
  const approves = (p: Player, partner: Player | null) => social || autoApproves(t, p, partner);
  if (input.mode !== "phone") {
    const reg = newRegistration(s, t.id, input.mode === "solo" ? "single" : "team", me.id, input.channelKey ?? null, agreed);
    newEntry(s, reg, me.id, approves(me, null));
    let inviteToken: string | null = null;
    if (input.mode === "invite") {
      inviteToken = token();
      s.invites.set(inviteToken, {
        id: s.id(), token: inviteToken, kind: "partner", tournamentId: t.id, createdBy: me.id, registrationId: reg.id,
        expiresAt: t.startsAt, usedAt: null,
      });
    }
    log(s, t.id, me.id, "application.created", { mode: input.mode, registrationId: reg.id });
    return { ok: true, registrationId: reg.id, inviteToken, warnings: applicationWarnings(me, null, t) };
  }

  if (input.partnerPhone === me.phone) return { ok: false, error: "partner_is_self" };
  let partner = findPlayerByPhone(s, input.partnerPhone);
  if (!partner) {
    if (!input.partner) return { ok: false, error: "partner_profile_required" };
    partner = upsertProfile(s, input.partnerPhone, input.partner, { shadow: true });
    log(s, t.id, me.id, "player.shadow_created", { playerId: partner.id });
  }
  if (activeEntry(s, t.id, partner.id)) return { ok: false, error: "partner_already_applied" };

  const reg = newRegistration(s, t.id, "team", me.id, input.channelKey ?? null, agreed);
  newEntry(s, reg, me.id, approves(me, partner));
  newEntry(s, reg, partner.id, approves(partner, me));
  log(s, t.id, me.id, "application.created", { mode: "phone", registrationId: reg.id, partnerId: partner.id });
  reconcile(s, reg);
  return { ok: true, registrationId: reg.id, inviteToken: null, warnings: applicationWarnings(me, partner, t) };
}

export type InviteError = "invalid" | "used" | "expired" | "self" | "already_applied" | "not_open" | "captain_left" | "rules_not_agreed" | "full";

export function inviteDetails(s: Store, inviteToken: string) {
  const inv = s.invites.get(inviteToken);
  if (!inv) return null;
  const captain = s.players.get(inv.createdBy)!;
  const t = s.tournaments.get(inv.tournamentId)!;
  return { invite: inv, captain, tournament: t };
}

export function acceptInvite(s: Store, playerId: string, inviteToken: string, agreedRules = false):
  { ok: true; tournamentId: string } | { ok: false; error: InviteError } {
  const inv = s.invites.get(inviteToken);
  if (!inv) return { ok: false, error: "invalid" };
  if (inv.usedAt) return { ok: false, error: "used" };
  if (s.now() > inv.expiresAt) return { ok: false, error: "expired" };
  if (inv.createdBy === playerId) return { ok: false, error: "self" };
  const t = s.tournaments.get(inv.tournamentId)!;
  if (t.status !== "open" || signupClosed(t, s.now())) return { ok: false, error: "not_open" };
  if (activeEntry(s, t.id, playerId)) return { ok: false, error: "already_applied" };
  if (t.playType === "social" && socialPlayers(s, t.id) + 1 > t.capacity * 2) return { ok: false, error: "full" };
  if (hasRules(t) && !agreedRules) return { ok: false, error: "rules_not_agreed" };
  const reg = s.registrations.get(inv.registrationId)!;
  const captainEntry = activeEntry(s, t.id, inv.createdBy);
  if (!captainEntry || captainEntry.registrationId !== reg.id) return { ok: false, error: "captain_left" };

  const me = s.players.get(playerId)!;
  const captain = s.players.get(inv.createdBy)!;
  const social = t.playType === "social";
  newEntry(s, reg, me.id, social || autoApproves(t, me, captain));
  if (!social && t.approvalMode === "auto" && captainEntry.status === "approved" && !autoApproves(t, captain, me)) {
    // the pair is over the cap: hold the captain for the organizer too
    captainEntry.status = "pending";
    captainEntry.decidedAt = null;
  }
  inv.usedAt = s.now();
  log(s, t.id, me.id, "invite.accepted", { registrationId: reg.id });
  reconcile(s, reg);
  return { ok: true, tournamentId: t.id };
}

/** A player in a competition with no partner (signed up solo, or their partner left) gets a fresh invite link. */
export function invitePartner(s: Store, playerId: string, tournamentId: string): { ok: true; inviteToken: string } | { ok: false; error: "not_applied" | "locked" | "has_partner" } {
  const t = s.tournaments.get(tournamentId);
  const e = activeEntry(s, tournamentId, playerId);
  if (!t || !e) return { ok: false, error: "not_applied" };
  if (t.status !== "open" || signupClosed(t, s.now()) || t.playType === "social") return { ok: false, error: "locked" };
  const reg = s.registrations.get(e.registrationId)!;
  if (entriesOf(s, reg.id).some(x => x.playerId !== playerId && ACTIVE.includes(x.status))) return { ok: false, error: "has_partner" };
  const open = [...s.invites.values()].find(i => i.registrationId === reg.id && i.createdBy === playerId && !i.usedAt && i.expiresAt > s.now());
  if (open) return { ok: true, inviteToken: open.token };
  reg.type = "team";
  const inviteToken = token();
  s.invites.set(inviteToken, {
    id: s.id(), token: inviteToken, kind: "partner", tournamentId, createdBy: playerId, registrationId: reg.id, expiresAt: t.startsAt, usedAt: null,
  });
  log(s, tournamentId, playerId, "invite.created", { registrationId: reg.id });
  return { ok: true, inviteToken };
}

export function withdraw(s: Store, playerId: string, tournamentId: string): { ok: true } | { ok: false; error: "not_applied" | "locked" } {
  const e = activeEntry(s, tournamentId, playerId);
  if (!e) return { ok: false, error: "not_applied" };
  if (s.tournaments.get(tournamentId)?.status !== "open") return { ok: false, error: "locked" };
  e.status = "withdrawn";
  log(s, tournamentId, playerId, "entry.withdrawn", { entryId: e.id });
  sendPartnerToPool(s, s.registrations.get(e.registrationId)!, playerId);
  return { ok: true };
}

export function decide(s: Store, actorId: string, entryId: string, approve: boolean) {
  const e = s.entries.get(entryId);
  if (!e || !ACTIVE.includes(e.status)) return { ok: false as const, error: "not_found" as const };
  e.status = approve ? "approved" : "rejected";
  e.decidedBy = actorId;
  e.decidedAt = s.now();
  s.activity.push({
    id: s.id(), tournamentId: e.tournamentId, actorType: "organizer", actorId,
    action: approve ? "entry.approved" : "entry.rejected", payload: { entryId, playerId: e.playerId }, createdAt: s.now(),
  });
  const reg = s.registrations.get(e.registrationId)!;
  if (approve) reconcile(s, reg);
  else sendPartnerToPool(s, reg, e.playerId);
  return { ok: true as const };
}

export interface MyStatus {
  entryId: string;
  entryStatus: EntryStatus;
  mode: "solo" | "team";
  playType: "social" | "competition";
  partner: { id: string; name: string; rating: number; side: PlaySide; entryStatus: EntryStatus } | null;
  team: { id: string; status: "in" | "waitlist"; sideClash: boolean; mySide: "right" | "left" } | null;
  inviteToken: string | null;
  warnings: Warning[];
}

/** My latest non-withdrawn entry in a tournament, with partner and team. */
export function myStatus(s: Store, playerId: string, tournamentId: string): MyStatus | null {
  const mine = [...s.entries.values()]
    .filter(e => e.tournamentId === tournamentId && e.playerId === playerId && e.status !== "withdrawn")
    .sort((a, b) => +a.createdAt - +b.createdAt)
    .at(-1);
  if (!mine) return null;
  const t = s.tournaments.get(tournamentId)!;
  const me = s.players.get(playerId)!;
  const reg = s.registrations.get(mine.registrationId)!;
  const pe = mine.status === "rejected" ? undefined
    : entriesOf(s, reg.id).find(e => e.playerId !== playerId && ACTIVE.includes(e.status));
  const p = pe ? s.players.get(pe.playerId)! : null;
  const team = [...s.teams.values()].find(x => x.registrationId === reg.id) ?? null;
  const inv = [...s.invites.values()].find(i => i.registrationId === reg.id && i.createdBy === playerId && !i.usedAt);
  return {
    entryId: mine.id,
    entryStatus: mine.status,
    mode: reg.type === "single" ? "solo" : "team",
    playType: t.playType,
    partner: p && pe ? { id: p.id, name: p.name, rating: p.rating, side: p.side, entryStatus: pe.status } : null,
    team: team && {
      id: team.id, status: team.status, sideClash: team.sideClash, mySide: team.rightPlayerId === playerId ? "right" : "left",
    },
    inviteToken: mine.status === "rejected" ? null : inv?.token ?? null,
    warnings: t.playType === "social" ? [] : applicationWarnings(me, p, t),
  };
}

/** Every tournament I have an entry in, newest first. */
export function myTournamentIds(s: Store, playerId: string): string[] {
  const ids = [...s.entries.values()].filter(e => e.playerId === playerId && e.status !== "withdrawn").map(e => e.tournamentId);
  return [...new Set(ids.reverse())];
}
