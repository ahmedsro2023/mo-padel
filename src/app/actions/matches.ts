"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMatchStore } from "@/lib/apply/dev-store";
import { currentPlayer } from "@/lib/auth/current";
import { bestSeat, joinCheck, partnerSeat, type SeatKey } from "@/lib/matches/engine";
import { claimHold, createMatch, holdSeat, joinMatch, leaveMatch } from "@/lib/matches/service";

const names = (ids: (string | null)[]) => ids.filter((x): x is string => !!x);

export type PreviewResult =
  | { ok: true; seat: SeatKey; pA: number; clash: boolean; partner: string | null; opponents: string[] }
  | { ok: false; error: string };

/** Where the smart seat would put me, before I commit. */
export async function previewJoin(matchId: string): Promise<PreviewResult> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const s = getMatchStore();
  const m = s.matches.get(matchId);
  if (!m) return { ok: false, error: "not_found" };
  const p = { id: me.id, rating: me.rating, side: me.side };
  const block = joinCheck(m, p, s.now());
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
  const r = joinMatch(getMatchStore(), me.id, matchId);
  revalidatePath("/matches");
  return r;
}

export async function holdAction(matchId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  const r = holdSeat(getMatchStore(), me.id, matchId);
  revalidatePath("/matches");
  return r.ok ? { ok: true as const, token: r.token, expiresAt: r.expiresAt.toISOString() } : r;
}

export async function claimAction(token: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  const r = claimHold(getMatchStore(), me.id, token);
  revalidatePath("/matches");
  return r;
}

export async function leaveAction(matchId: string) {
  const me = await currentPlayer();
  if (!me) return { ok: false as const, error: "login" };
  const r = leaveMatch(getMatchStore(), me.id, matchId);
  revalidatePath("/matches");
  return r;
}

export interface NewMatchDraft { venue: string; court: string; startsAt: string; levelMin: number; levelMax: number; note: string; join: boolean }

export async function createMatchAction(d: NewMatchDraft): Promise<{ ok: false; error: string }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const venue = d.venue.trim().slice(0, 80);
  if (venue.length < 2) return { ok: false, error: "venue" };
  const startsAt = new Date(d.startsAt);
  if (Number.isNaN(+startsAt)) return { ok: false, error: "past" };
  const lo = Math.max(0, Math.min(7, Math.round(d.levelMin * 10) / 10));
  const hi = Math.max(lo, Math.min(7, Math.round(d.levelMax * 10) / 10));
  const r = createMatch(getMatchStore(), me.id, {
    venue, court: d.court.trim().slice(0, 12), startsAt, levelMin: lo, levelMax: hi, note: d.note.trim().slice(0, 140), join: d.join,
  });
  if (!r.ok) return r;
  revalidatePath("/matches");
  redirect(`/m/${r.match.code}?new=1`);
}
