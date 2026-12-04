import { randomInt } from "node:crypto";
import type { Store } from "@/lib/apply/store";
import { shortCode } from "@/lib/links/short-code";
import { bestSeat, emptyMatch, HOLD_MS, joinCheck, partnerSeat, SEATS, type JoinBlock, type MatchState, type SeatKey } from "./engine";

export interface OpenMatch extends MatchState {
  id: string;
  code: string;
  createdBy: string;
  venue: string;
  court: string;
  note: string;
  /** pending = a player posted it and the organizer hasn't confirmed it yet */
  status: "pending" | "open" | "cancelled";
  createdAt: Date;
  /** demo content: shown with an "Example" tag and can't be joined */
  example?: boolean;
}

export type MatchStore = Pick<Store, "players" | "id" | "now"> & { matches: Map<string, OpenMatch> };

const TOKEN = "abcdefghjkmnpqrstuvwxyz23456789";
const token = () => Array.from({ length: 10 }, () => TOKEN[randomInt(TOKEN.length)]).join("");
const seatPlayer = (s: MatchStore, id: string) => {
  const p = s.players.get(id);
  return p ? { id: p.id, rating: p.rating, side: p.side } : null;
};

export interface CreateInput {
  venue: string; court: string; startsAt: Date; levelMin: number; levelMax: number; note: string;
  /** seat the creator straight away */
  join: boolean;
  /** organizers' matches go live at once; players' wait for confirmation */
  approved?: boolean;
}

export function createMatch(s: MatchStore, creatorId: string, i: CreateInput):
  { ok: true; match: OpenMatch } | { ok: false; error: "past" | "out_of_band" | "no_player" } {
  const me = seatPlayer(s, creatorId);
  if (!me) return { ok: false, error: "no_player" };
  if (i.startsAt <= s.now()) return { ok: false, error: "past" };
  let code = shortCode();
  while ([...s.matches.values()].some(m => m.code === code)) code = shortCode();
  const match: OpenMatch = {
    ...emptyMatch({ levelMin: i.levelMin, levelMax: i.levelMax, startsAt: i.startsAt }),
    id: s.id(), code, createdBy: creatorId, venue: i.venue, court: i.court, note: i.note, status: i.approved === false ? "pending" : "open", createdAt: s.now(),
  };
  if (i.join) {
    const block = joinCheck(match, me, s.now());
    if (block === "out_of_band") return { ok: false, error: "out_of_band" };
    const seat = bestSeat(match, me, s.now())!;
    match.seats[seat.seat] = { kind: "player", player: me };
  }
  s.matches.set(match.id, match);
  return { ok: true, match };
}

export type JoinResult = { ok: true; seat: SeatKey; pA: number; clash: boolean } | { ok: false; error: JoinBlock | "not_found" | "no_player" };

export function joinMatch(s: MatchStore, playerId: string, matchId: string): JoinResult {
  const m = s.matches.get(matchId);
  const me = seatPlayer(s, playerId);
  if (!m || m.status !== "open") return { ok: false, error: "not_found" };
  if (!me) return { ok: false, error: "no_player" };
  const block = joinCheck(m, me, s.now());
  if (block) return { ok: false, error: block };
  const choice = bestSeat(m, me, s.now())!;
  m.seats[choice.seat] = { kind: "player", player: me };
  return { ok: true, ...choice };
}

export function seatOf(m: OpenMatch, playerId: string): SeatKey | null {
  return SEATS.find(k => { const x = m.seats[k]; return x.kind === "player" && x.player.id === playerId; }) ?? null;
}

export function holdSeat(s: MatchStore, playerId: string, matchId: string):
  { ok: true; seat: SeatKey; token: string; expiresAt: Date } | { ok: false; error: "not_found" | "not_in" | "partner_taken" } {
  const m = s.matches.get(matchId);
  if (!m || m.status !== "open") return { ok: false, error: "not_found" };
  const mine = seatOf(m, playerId);
  if (!mine) return { ok: false, error: "not_in" };
  const seat = partnerSeat(mine);
  const cur = m.seats[seat];
  if (cur.kind === "player" || (cur.kind === "hold" && cur.expiresAt > s.now())) return { ok: false, error: "partner_taken" };
  const t = token();
  const expiresAt = new Date(s.now().getTime() + HOLD_MS);
  m.seats[seat] = { kind: "hold", byId: playerId, token: t, expiresAt };
  return { ok: true, seat, token: t, expiresAt };
}

export function findHold(s: MatchStore, t: string) {
  for (const m of s.matches.values()) {
    for (const k of SEATS) {
      const x = m.seats[k];
      if (x.kind === "hold" && x.token === t) return { match: m, seat: k, hold: x };
    }
  }
  return null;
}

export function claimHold(s: MatchStore, playerId: string, t: string):
  { ok: true; matchId: string; seat: SeatKey } | { ok: false; error: "invalid" | "expired" | "no_player" | Exclude<JoinBlock, "full"> } {
  const h = findHold(s, t);
  if (!h) return { ok: false, error: "invalid" };
  if (h.hold.expiresAt <= s.now()) return { ok: false, error: "expired" };
  const me = seatPlayer(s, playerId);
  if (!me) return { ok: false, error: "no_player" };
  const block = joinCheck({ ...h.match, seats: { ...h.match.seats, [h.seat]: { kind: "empty" } } }, me, s.now());
  if (block && block !== "full") return { ok: false, error: block };
  h.match.seats[h.seat] = { kind: "player", player: me };
  return { ok: true, matchId: h.match.id, seat: h.seat };
}

export function leaveMatch(s: MatchStore, playerId: string, matchId: string): { ok: true } | { ok: false; error: "not_found" | "not_in" | "started" } {
  const m = s.matches.get(matchId);
  if (!m) return { ok: false, error: "not_found" };
  if (s.now() >= m.startsAt) return { ok: false, error: "started" };
  const mine = seatOf(m, playerId);
  if (!mine) return { ok: false, error: "not_in" };
  m.seats[mine] = { kind: "empty" };
  for (const k of SEATS) { const x = m.seats[k]; if (x.kind === "hold" && x.byId === playerId) m.seats[k] = { kind: "empty" }; }
  return { ok: true };
}
