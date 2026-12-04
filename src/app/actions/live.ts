"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import type { LiveConfig } from "@/lib/engine/social";
import {
  addWalkIn, checkInAll, saveConfig, saveScore, setPlayer, startRound, syncSignedUp, undoRound,
} from "@/lib/live/service";

/** The event's organizer or the admin runs the day. */
async function runner(tournamentId: string) {
  const me = await currentPlayer();
  if (!me) return null;
  const t = await findById(tournamentId);
  if (!t) return null;
  const db = await getDb();
  return t.organizerId === me.id || (await isAdmin(db, me.id)) ? { db, t } : null;
}

const refresh = (t: { id: string; slug: string }) => {
  revalidatePath(`/org/t/${t.id}/live`);
  revalidatePath(`/t/${t.slug}/live`);
};

export async function liveConfigAction(tournamentId: string, cfg: LiveConfig) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  await saveConfig(r.db, tournamentId, cfg);
  refresh(r.t);
  return { ok: true as const };
}

export async function syncPlayersAction(tournamentId: string) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  await syncSignedUp(r.db, tournamentId);
  refresh(r.t);
  return { ok: true as const };
}

export async function walkInAction(tournamentId: string, name: string, rating: number) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  const res = await addWalkIn(r.db, tournamentId, name, rating);
  refresh(r.t);
  return res;
}

export async function playerFlagsAction(tournamentId: string, id: string, flags: { checkedIn?: boolean; active?: boolean }) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  await setPlayer(r.db, tournamentId, id, flags);
  refresh(r.t);
  return { ok: true as const };
}

export async function checkInAllAction(tournamentId: string) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  await checkInAll(r.db, tournamentId);
  refresh(r.t);
  return { ok: true as const };
}

export async function startRoundAction(tournamentId: string) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const, error: "busy" as const };
  const res = await startRound(r.db, tournamentId);
  refresh(r.t);
  return res;
}

export async function undoRoundAction(tournamentId: string) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  const res = await undoRound(r.db, tournamentId);
  refresh(r.t);
  return res;
}

export async function scoreAction(tournamentId: string, matchId: string, a: number, b: number, version: number) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const, error: "not_found" as const };
  const res = await saveScore(r.db, tournamentId, matchId, a, b, version);
  refresh(r.t);
  return res;
}
