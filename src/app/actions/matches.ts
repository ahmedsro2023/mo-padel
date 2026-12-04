"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { matchIdForHold, readMatches, writeMatch } from "@/lib/db/uow";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";
import { listAllVenues } from "@/lib/data/venues";
import { bestSeat, joinCheck, partnerSeat, type SeatKey } from "@/lib/matches/engine";
import { claimHold, createMatch, holdSeat, joinMatch, leaveMatch } from "@/lib/matches/service";

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const names = (ids: (string | null)[]) => ids.filter((x): x is string => !!x);

export type PreviewResult =
  | { ok: true; seat: SeatKey; pA: number; clash: boolean; partner: string | null; opponents: string[] }
  | { ok: false; error: string };

/** Where the smart seat would put me, before I commit. */
export async function previewJoin(matchId: string): Promise<PreviewResult> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  if (!isId(matchId)) return { ok: false, error: "not_found" };
  const s = await readMatches(eq(schema.openMatches.id, matchId) as ReturnType<typeof sql>, [me.id]);
  const m = s.matches.get(matchId);
  if (!m) return { ok: false, error: "not_found" };
  const p = { id: me.id, rating: me.rating, side: me.side };
  const block = joinCheck(m, p, s.now());
  if (m.example) return { ok: false, error: "example" };
  if (block) return { ok: false, error: block };
  const c = bestSeat(m, p, s.now())!;
  const nameAt = (k: SeatKey) => { const x = m.seats[k]; return x.kind === "player" ? s.players.get(x.player.id)?.name ?? null : null; };
  const team = c.seat.startsWith("a") ? "a" : "b";
  const other = team === "a" ? "b" : "a";
  return {
    ok: true, ...c,
    partner: nameAt(partnerSeat(c.seat)),
    opponents: names([nameAt(`${other}Right` as SeatKey), nameAt(`${other}Left` as SeatKey)]),
  };
}

export async function joinAction(matchId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  if (!isId(matchId)) return { ok: false as const, error: "not_found" };
  const r = await writeMatch(matchId, [me.id], ms => (ms.matches.get(matchId)?.example ? { ok: false as const, error: "example" } : joinMatch(ms, me.id, matchId)));
  revalidatePath("/matches");
  return r;
}

export async function holdAction(matchId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  if (!isId(matchId)) return { ok: false as const, error: "not_found" };
  const r = await writeMatch(matchId, [me.id], ms => (ms.matches.get(matchId)?.example ? { ok: false as const, error: "example" } : holdSeat(ms, me.id, matchId)));
  revalidatePath("/matches");
  return r.ok ? { ok: true as const, token: r.token, expiresAt: r.expiresAt.toISOString() } : r;
}

export async function claimAction(token: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  const matchId = await matchIdForHold(token);
  if (!matchId) return { ok: false as const, error: "invalid" };
  const r = await writeMatch(matchId, [me.id], ms => (ms.matches.get(matchId)?.example ? { ok: false as const, error: "example" } : claimHold(ms, me.id, token)));
  revalidatePath("/matches");
  return r;
}

export async function leaveAction(matchId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  if (!isId(matchId)) return { ok: false as const, error: "not_found" };
  const r = await writeMatch(matchId, [me.id], ms => leaveMatch(ms, me.id, matchId));
  revalidatePath("/matches");
  return r;
}

export interface NewMatchDraft { venue: string; court: string; startsAt: string; levelMin: number; levelMax: number; note: string; join: boolean }

export async function createMatchAction(d: NewMatchDraft): Promise<{ ok: false; error: string }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  // only the places we run: when any are saved, the match must be at one of them
  const places = await listAllVenues();
  const place = places.find(v => v.name.trim().toLowerCase() === d.venue.trim().toLowerCase());
  const venue = place ? place.name : d.venue.trim().slice(0, 80);
  if (venue.length < 2 || (places.length > 0 && !place)) return { ok: false, error: "venue" };
  const organizer = !!(await currentOrganizer());
  const startsAt = new Date(d.startsAt);
  if (Number.isNaN(+startsAt)) return { ok: false, error: "past" };
  const lo = Math.max(0, Math.min(7, Math.round(d.levelMin * 10) / 10));
  const hi = Math.max(lo, Math.min(7, Math.round(d.levelMax * 10) / 10));
  const r = await writeMatch(null, [me.id], ms => createMatch(ms, me.id, {
    venue, court: d.court.trim().slice(0, 12), startsAt, levelMin: lo, levelMax: hi, note: d.note.trim().slice(0, 140), join: d.join, approved: organizer,
  }));
  if (!r.ok) return r;
  revalidatePath("/matches");
  revalidatePath("/org/matches");
  redirect(`/m/${r.match.code}?new=1`);
}
