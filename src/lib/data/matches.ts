import type { SeatView } from "@/components/matches/Court";
import { getMatchStore } from "@/lib/apply/dev-store";
import { openSeats, predictA, SEATS, type SeatKey } from "@/lib/matches/engine";
import type { OpenMatch } from "@/lib/matches/service";

export interface MatchView {
  id: string;
  code: string;
  venue: string;
  court: string;
  note: string;
  startsAt: Date;
  levelMin: number;
  levelMax: number;
  seats: Record<SeatKey, SeatView>;
  pA: number;
  open: number;
  mySeat: SeatKey | null;
  myHold: { seat: SeatKey; token: string; expiresAt: Date } | null;
  creatorName: string;
}

const initials = (n: string) => n.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();

export function toView(m: OpenMatch, meId: string | null): MatchView {
  const s = getMatchStore();
  const now = s.now();
  const seats = {} as Record<SeatKey, SeatView>;
  let mySeat: SeatKey | null = null;
  let myHold: MatchView["myHold"] = null;
  for (const k of SEATS) {
    const x = m.seats[k];
    if (x.kind === "player") {
      const p = s.players.get(x.player.id);
      const name = p?.name ?? "?";
      seats[k] = { kind: "player", name: name.split(" ")[0]!, initials: initials(name), rating: x.player.rating, me: x.player.id === meId };
      if (x.player.id === meId) mySeat = k;
    } else if (x.kind === "hold" && x.expiresAt > now) {
      seats[k] = { kind: "hold" };
      if (x.byId === meId) myHold = { seat: k, token: x.token, expiresAt: x.expiresAt };
    } else seats[k] = { kind: "open" };
  }
  return {
    id: m.id, code: m.code, venue: m.venue, court: m.court, note: m.note, startsAt: m.startsAt,
    levelMin: m.levelMin, levelMax: m.levelMax, seats, pA: predictA(m, now), open: openSeats(m, now).length,
    mySeat, myHold, creatorName: s.players.get(m.createdBy)?.name ?? "",
  };
}

export type MatchTab = "open" | "mine" | "past";

export async function listMatches(tab: MatchTab, meId: string | null, atLevel?: number | null): Promise<MatchView[]> {
  const s = getMatchStore();
  const now = s.now();
  return [...s.matches.values()]
    .filter(m => m.status === "open")
    .filter(m => (tab === "past" ? m.startsAt <= now : m.startsAt > now))
    .filter(m => tab !== "mine" || SEATS.some(k => { const x = m.seats[k]; return x.kind === "player" && x.player.id === meId; }))
    .filter(m => atLevel == null || (atLevel >= m.levelMin && atLevel <= m.levelMax + 0.05))
    .sort((a, b) => (tab === "past" ? +b.startsAt - +a.startsAt : +a.startsAt - +b.startsAt))
    .map(m => toView(m, meId));
}

export async function findMatchByCode(code: string, meId: string | null): Promise<MatchView | null> {
  const m = [...getMatchStore().matches.values()].find(x => x.code === code);
  return m ? toView(m, meId) : null;
}

export async function holdDetails(token: string) {
  const s = getMatchStore();
  for (const m of s.matches.values()) for (const k of SEATS) {
    const x = m.seats[k];
    if (x.kind === "hold" && x.token === token) return { code: m.code, byName: s.players.get(x.byId)?.name ?? "", expired: x.expiresAt <= s.now() };
  }
  return null;
}
