import { and, desc, eq, gt, ilike, inArray, isNotNull, like, not, or, sql, asc } from "drizzle-orm";
import { withdraw } from "@/lib/apply/service";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { writeTournament } from "@/lib/db/uow";
import { RULES_MAX } from "@/content/padel-rules";
import { ratingSchema } from "@/lib/validation";
import { eventExtras } from "@/lib/data/event-extras";
import { SHARE_MESSAGE_MAX } from "@/lib/links/share";

/**
 * Editing and deleting players, tournaments and open matches. Callers check who may do it
 * (admin for anything, organizers for their own tournaments). Every function takes the database
 * so tests can run it on PGlite.
 */

export const DELETED_NAME = "Deleted player";

/** A deleted player has no number and no password; example players have an "example:" number. */
const visiblePlayer = and(
  or(isNotNull(s.players.phone), isNotNull(s.players.passwordHash)),
  or(sql`${s.players.phone} is null`, not(like(s.players.phone, "example:%"))),
);

export interface AdminPlayerRow {
  id: string; name: string; phone: string | null; email: string | null; rating: number; side: "right" | "left" | "both";
  hasPassword: boolean; organizer: boolean; createdAt: Date;
}

export async function listPlayers(db: DB, q = "", limit = 100): Promise<AdminPlayerRow[]> {
  const term = q.trim();
  const digits = term.replace(/\D/g, "").replace(/^0/, "");
  const match = term
    ? or(ilike(s.players.name, `%${term}%`), ilike(s.players.email, `%${term}%`), ...(digits.length >= 3 ? [like(s.players.phone, `%${digits}%`)] : []))
    : undefined;
  const rows = await db.select({ p: s.players, org: s.organizers.playerId }).from(s.players)
    .leftJoin(s.organizers, eq(s.organizers.playerId, s.players.id))
    .where(and(visiblePlayer, match)).orderBy(desc(s.players.createdAt)).limit(limit);
  return rows.map(({ p, org }) => ({
    id: p.id, name: p.name, phone: p.phone, email: p.email, rating: p.rating, side: p.side,
    hasPassword: !!p.passwordHash, organizer: !!org, createdAt: p.createdAt,
  }));
}

export async function playerForAdmin(db: DB, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ p: s.players, org: s.organizers.playerId }).from(s.players)
    .leftJoin(s.organizers, eq(s.organizers.playerId, s.players.id)).where(and(eq(s.players.id, id), visiblePlayer));
  return row ? { ...row.p, organizer: !!row.org } : null;
}

/**
 * Delete a player: they leave every tournament that hasn't started (their partner goes back to
 * the pool) and every upcoming open match; their number, email, password and photo are removed.
 * Results already played stay, under "Deleted player", so other players' history still adds up.
 */
export async function deletePlayer(db: DB, playerId: string): Promise<{ ok: true } | { ok: false; error: "not_found" | "organizer" }> {
  const p = await playerForAdmin(db, playerId);
  if (!p) return { ok: false, error: "not_found" };
  if (p.organizer) return { ok: false, error: "organizer" };

  const open = await db.selectDistinct({ id: s.entries.tournamentId }).from(s.entries)
    .innerJoin(s.tournaments, eq(s.tournaments.id, s.entries.tournamentId))
    .where(and(eq(s.entries.playerId, playerId), inArray(s.entries.status, ["pending", "approved"]), eq(s.tournaments.status, "open")));
  for (const t of open) await writeTournament(t.id, { players: [playerId] }, st => withdraw(st, playerId, t.id), db);

  await db.transaction(async tx => {
    // upcoming open matches: free their seat (or their hold); cancel the ones they created
    await tx.execute(sql`
      update ${s.openMatches} set seats = (
        select jsonb_object_agg(k, case
          when (v->>'kind' = 'player' and v->'player'->>'id' = ${playerId}) or (v->>'kind' = 'hold' and v->>'byId' = ${playerId})
          then '{"kind":"empty"}'::jsonb else v end)
        from jsonb_each(${s.openMatches.seats}) as e(k, v))
      where ${s.openMatches.startsAt} > now() and ${s.openMatches.seats}::text like ${"%" + playerId + "%"}`);
    await tx.update(s.openMatches).set({ status: "cancelled" })
      .where(and(eq(s.openMatches.createdBy, playerId), gt(s.openMatches.startsAt, new Date())));
    await tx.update(s.players).set({
      name: DELETED_NAME, phone: null, email: null, passwordHash: null, photoId: null, photoUrl: null, claimedAt: null,
    }).where(eq(s.players.id, playerId));
    await tx.delete(s.playerPhotos).where(eq(s.playerPhotos.playerId, playerId));
  });
  return { ok: true };
}

/** Everything that hangs off a tournament, children before parents. */
const TOURNAMENT_CHILDREN = [s.liveMatches, s.livePlayers, s.activityLog, s.invites, s.matches, s.teams, s.entries, s.registrations, s.shareChannels,
  s.slugHistory, s.tournamentOrganizers, s.linkEvents, s.groups] as const;

export async function deleteTournament(db: DB, tournamentId: string) {
  await db.transaction(async tx => {
    for (const t of TOURNAMENT_CHILDREN) await tx.execute(sql`delete from ${t} where tournament_id = ${tournamentId}`);
    await tx.delete(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  });
}

export interface TournamentEdit {
  name: string; startsAt: string; venueId: string | null; venueName: string; capacity: number;
  levelMin: number; levelMax: number; approvalMode: "auto" | "manual"; prize: string; rules: string;
  status: "draft" | "open" | "running" | "closed";
  description: string; endsAt: string; closesAt: string; isPrivate: boolean; courts: string[]; category: string;
  socialEntry: "solo" | "pairs" | "both";
  /** custom WhatsApp message; empty = default */
  shareMessage?: string;
}
export type TournamentEditError = "name" | "date" | "capacity" | "capacity_low" | "levels" | "venue" | "closes" | "message";

/** Change a tournament's details. The link (slug) never changes, so shared links keep working. */
export async function updateTournament(db: DB, tournamentId: string, d: TournamentEdit, taken: number):
  Promise<{ ok: true } | { ok: false; error: TournamentEditError }> {
  const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  if (!t) return { ok: false, error: "name" };
  const name = d.name.trim();
  if (name.length < 3 || name.length > 60) return { ok: false, error: "name" };
  const startsAt = new Date(d.startsAt);
  if (Number.isNaN(+startsAt)) return { ok: false, error: "date" };
  if (!Number.isInteger(d.capacity) || d.capacity < 4 || d.capacity > 64) return { ok: false, error: "capacity" };
  const social = t.playType === "social";
  // social counts players (2 per place), competition counts teams
  if ((social ? d.capacity * 2 : d.capacity) < taken) return { ok: false, error: "capacity_low" };
  const lo = ratingSchema.safeParse(d.levelMin), hi = ratingSchema.safeParse(d.levelMax);
  if (!social && (!lo.success || !hi.success || lo.data > hi.data)) return { ok: false, error: "levels" };
  const venue = d.venueName.trim();
  if (venue.length < 2) return { ok: false, error: "venue" };
  const { closesBad, ...extras } = eventExtras(d, startsAt);
  if (closesBad) return { ok: false, error: "closes" };
  const shareMessage = (d.shareMessage ?? "").trim();
  if (shareMessage.length > SHARE_MESSAGE_MAX) return { ok: false, error: "message" };

  await db.update(s.tournaments).set({
    name, startsAt, capacity: d.capacity, venue, venueId: d.venueId,
    ...(social ? {} : { levelMin: lo.data!, levelMax: hi.data!, approvalMode: d.approvalMode, rules: d.rules.trim().slice(0, RULES_MAX) || null }),
    prize: d.prize.trim().slice(0, 120) || null, status: d.status, shareMessage: shareMessage || null, ...extras,
  }).where(eq(s.tournaments.id, tournamentId));
  return { ok: true };
}

export interface MatchEdit { venue: string; court: string; startsAt: string; levelMin: number; levelMax: number; note: string }

export async function updateOpenMatch(db: DB, id: string, d: MatchEdit): Promise<{ ok: true } | { ok: false; error: "venue" | "date" | "levels" }> {
  const venue = d.venue.trim().slice(0, 80);
  if (venue.length < 2) return { ok: false, error: "venue" };
  const startsAt = new Date(d.startsAt);
  if (Number.isNaN(+startsAt)) return { ok: false, error: "date" };
  const lo = ratingSchema.safeParse(d.levelMin), hi = ratingSchema.safeParse(d.levelMax);
  if (!lo.success || !hi.success || lo.data > hi.data) return { ok: false, error: "levels" };
  await db.update(s.openMatches).set({
    venue, court: d.court.trim().slice(0, 40), note: d.note.trim().slice(0, 200), startsAt, levelMin: lo.data, levelMax: hi.data,
  }).where(eq(s.openMatches.id, id));
  return { ok: true };
}

export async function deleteOpenMatch(db: DB, id: string) {
  await db.delete(s.openMatches).where(eq(s.openMatches.id, id));
}

export async function listOpenMatches(db: DB, limit = 100, createdBy?: string) {
  return db.select({
    id: s.openMatches.id, code: s.openMatches.code, venue: s.openMatches.venue, court: s.openMatches.court,
    startsAt: s.openMatches.startsAt, status: s.openMatches.status, example: s.openMatches.example,
    seats: s.openMatches.seats, by: s.players.name,
  }).from(s.openMatches).leftJoin(s.players, eq(s.players.id, s.openMatches.createdBy))
    .where(createdBy ? eq(s.openMatches.createdBy, createdBy) : undefined)
    .orderBy(desc(s.openMatches.startsAt)).limit(limit);
}

/** Matches players posted that wait for an organizer, soonest first. */
export async function listPendingMatches(db: DB) {
  return db.select({
    id: s.openMatches.id, code: s.openMatches.code, venue: s.openMatches.venue, court: s.openMatches.court, note: s.openMatches.note,
    startsAt: s.openMatches.startsAt, levelMin: s.openMatches.levelMin, levelMax: s.openMatches.levelMax,
    by: s.players.name, phone: s.players.phone,
  }).from(s.openMatches).leftJoin(s.players, eq(s.players.id, s.openMatches.createdBy))
    .where(eq(s.openMatches.status, "pending")).orderBy(asc(s.openMatches.startsAt));
}

export async function openMatchById(db: DB, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [m] = await db.select().from(s.openMatches).where(eq(s.openMatches.id, id));
  return m ?? null;
}
