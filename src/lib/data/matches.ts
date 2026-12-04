import { and, eq, gt, lte, sql } from "drizzle-orm";
import type { SeatView } from "@/components/matches/Court";
import { matchIdForHold, readMatches } from "@/lib/db/uow";
import * as s from "@/lib/db/schema";
import { examplesHidden } from "@/lib/examples";
import { openSeats, predictA, SEATS, type SeatKey } from "@/lib/matches/engine";
import type { MatchStore, OpenMatch } from "@/lib/matches/service";

export interface MatchView {
  id: string;
  status: "pending" | "open" | "cancelled";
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
  example: boolean;
}

const initials = (n: string) => n.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();

export function toView(ms: MatchStore, m: OpenMatch, meId: string | null): MatchView {
  const now = ms.now();
  const seats = {} as Record<SeatKey, SeatView>;
  let mySeat: SeatKey | null = null;
  let myHold: MatchView["myHold"] = null;
  for (const k of SEATS) {
    const x = m.seats[k];
    if (x.kind === "player") {
      const name = ms.players.get(x.player.id)?.name ?? "?";
      seats[k] = { kind: "player", name: name.split(" ")[0]!, initials: initials(name), rating: x.player.rating, me: x.player.id === meId };
      if (x.player.id === meId) mySeat = k;
    } else if (x.kind === "hold" && x.expiresAt > now) {
      seats[k] = { kind: "hold" };
      if (x.byId === meId) myHold = { seat: k, token: x.token, expiresAt: x.expiresAt };
    } else seats[k] = { kind: "open" };
  }
  return {
    id: m.id, status: m.status, code: m.code, venue: m.venue, court: m.court, note: m.note, startsAt: m.startsAt,
    levelMin: m.levelMin, levelMax: m.levelMax, seats, pA: predictA(m, now), open: openSeats(m, now).length,
    mySeat, myHold, creatorName: ms.players.get(m.createdBy)?.name ?? "", example: !!m.example,
  };
}

export type MatchTab = "open" | "mine" | "past";

export async function listMatches(tab: MatchTab, meId: string | null, atLevel?: number | null): Promise<MatchView[]> {
  const now = new Date();
  const ms = await readMatches(and(
    eq(s.openMatches.status, "open"),
    examplesHidden() ? eq(s.openMatches.example, false) : undefined,
    tab === "past" ? lte(s.openMatches.startsAt, now) : gt(s.openMatches.startsAt, now),
    atLevel == null ? undefined : and(sql`${s.openMatches.levelMin} <= ${atLevel}`, sql`${s.openMatches.levelMax} + 0.05 >= ${atLevel}`),
    tab === "mine" && meId ? sql`jsonb_path_exists(${s.openMatches.seats}, '$.* ? (@.player.id == $me)', jsonb_build_object('me', ${meId}::text))` : undefined,
  ) as ReturnType<typeof sql>);
  return [...ms.matches.values()]
    .sort((a, b) => (tab === "past" ? +b.startsAt - +a.startsAt : +a.startsAt - +b.startsAt))
    .map(m => toView(ms, m, meId));
}

export async function findMatchByCode(code: string, meId: string | null): Promise<MatchView | null> {
  const ms = await readMatches(eq(s.openMatches.code, code) as ReturnType<typeof sql>);
  const m = [...ms.matches.values()][0];
  return m ? toView(ms, m, meId) : null;
}

export async function holdDetails(token: string) {
  const id = await matchIdForHold(token);
  if (!id) return null;
  const ms = await readMatches(eq(s.openMatches.id, id) as ReturnType<typeof sql>);
  const m = ms.matches.get(id)!;
  for (const k of SEATS) {
    const x = m.seats[k];
    if (x.kind === "hold" && x.token === token) return { code: m.code, byName: ms.players.get(x.byId)?.name ?? "", expired: x.expiresAt <= new Date() };
  }
  return null;
}

/** The "open match" WhatsApp template of the organizer who created this match, if they set one. */
export async function matchTemplate(code: string): Promise<string | null> {
  const { getDb } = await import("@/lib/db/client");
  const db = await getDb();
  const [r] = await db.select({ t: s.organizers.messageTemplates }).from(s.openMatches)
    .innerJoin(s.organizers, eq(s.organizers.playerId, s.openMatches.createdBy)).where(eq(s.openMatches.code, code));
  return r?.t?.match?.trim() || null;
}
