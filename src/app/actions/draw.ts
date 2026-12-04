"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { makeDrawDb, publishDraw, saveResult } from "@/lib/draw/service";
import type { DrawOptions, ResultInput } from "@/lib/engine/draw";

async function runner(tournamentId: string) {
  const me = await currentPlayer();
  if (!me) return null;
  const t = await findById(tournamentId);
  if (!t) return null;
  const db = await getDb();
  return t.organizerId === me.id || (await isAdmin(db, me.id)) ? { db, t } : null;
}

const refresh = (t: { id: string; slug: string }) => {
  revalidatePath(`/org/t/${t.id}/draw`);
  revalidatePath(`/t/${t.slug}`, "layout");
};

export async function makeDrawAction(tournamentId: string, order: string[], options: Partial<DrawOptions>, courts: string[]) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const, error: "teams" as const };
  const res = await makeDrawDb(r.db, tournamentId, order, options, courts);
  refresh(r.t);
  return res;
}

export async function publishDrawAction(tournamentId: string) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const };
  await publishDraw(r.db, tournamentId);
  refresh(r.t);
  return { ok: true as const };
}

export async function resultAction(tournamentId: string, matchId: string, input: ResultInput, version: number, force = false) {
  const r = await runner(tournamentId);
  if (!r) return { ok: false as const, error: "not_found" as const };
  const res = await saveResult(r.db, tournamentId, matchId, input, version, force);
  refresh(r.t);
  return res;
}
