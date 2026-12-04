"use server";

import { revalidatePath } from "next/cache";
import { isAdmin, updateProfile, type ProfileUpdate } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import {
  deleteOpenMatch, deletePlayer, deleteTournament, openMatchById, updateOpenMatch, updateTournament, type MatchEdit, type TournamentEdit,
} from "@/lib/admin/manage";
import { findById } from "@/lib/data/tournaments";
import { filled } from "@/lib/data/types";
import { venueById } from "@/lib/data/venues";
import { getDb } from "@/lib/db/client";

const forbidden = { ok: false as const, error: "forbidden" as const };

async function admin() {
  const me = await currentPlayer();
  const db = await getDb();
  return me && (await isAdmin(db, me.id)) ? { me, db } : null;
}

/** The tournament's organizer, or the admin. */
async function canEdit(tournamentId: string) {
  const me = await currentPlayer();
  if (!me) return null;
  const t = await findById(tournamentId);
  if (!t) return null;
  const db = await getDb();
  return t.organizerId === me.id || (await isAdmin(db, me.id)) ? { me, db, t } : null;
}

export async function adminUpdatePlayerAction(playerId: string, input: ProfileUpdate) {
  const a = await admin();
  if (!a) return forbidden;
  const r = await updateProfile(a.db, playerId, input);
  revalidatePath("/org/admin");
  return r;
}

export async function adminDeletePlayerAction(playerId: string) {
  const a = await admin();
  if (!a) return forbidden;
  const r = await deletePlayer(a.db, playerId);
  revalidatePath("/", "layout");
  return r;
}

export async function updateTournamentAction(tournamentId: string, d: TournamentEdit) {
  const c = await canEdit(tournamentId);
  if (!c) return forbidden;
  // a saved place of the tournament's organizer, or keep the current one
  const owner = c.t.organizerId ?? undefined;
  const place = d.venueId && d.venueId !== c.t.venueId ? await venueById(d.venueId, owner) : null;
  const venue = place ? { venueId: place.id, venueName: place.name } : { venueId: c.t.venueId, venueName: c.t.venue };
  const r = await updateTournament(c.db, tournamentId, { ...d, ...venue }, filled(c.t).n);
  revalidatePath("/", "layout");
  return r;
}

export async function deleteTournamentAction(tournamentId: string) {
  const c = await canEdit(tournamentId);
  if (!c) return forbidden;
  await deleteTournament(c.db, tournamentId);
  revalidatePath("/", "layout");
  return { ok: true as const };
}

/** The match's creator, or the admin. */
async function canEditMatch(id: string) {
  const me = await currentPlayer();
  if (!me) return null;
  const db = await getDb();
  const m = await openMatchById(db, id);
  if (!m) return null;
  return m.createdBy === me.id || (await isAdmin(db, me.id)) ? { db } : null;
}

export async function adminUpdateMatchAction(id: string, d: MatchEdit) {
  const a = await canEditMatch(id);
  if (!a) return forbidden;
  const r = await updateOpenMatch(a.db, id, d);
  revalidatePath("/", "layout");
  return r;
}

export async function adminDeleteMatchAction(id: string) {
  const a = await canEditMatch(id);
  if (!a) return forbidden;
  await deleteOpenMatch(a.db, id);
  revalidatePath("/", "layout");
  return { ok: true as const };
}
