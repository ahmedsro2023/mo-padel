import { and, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { DB } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { periodRange } from "@/lib/engine/rankings";
import { rankings } from "./rankings";
import { portfolio } from "./report";
import { pendingCounts } from "./tournaments";
import type { TournamentView } from "./types";

export type Stage = "live" | "upcoming" | "drafts" | "past";
export const STAGES: Stage[] = ["upcoming", "live", "drafts", "past"];

/** An event counts as live from its start until 12 hours later, or while the organizer has it running. */
const LIVE_WINDOW = 12 * 3600_000;

export function stageOf(x: TournamentView, now: Date): Stage {
  if (x.status === "draft") return "drafts";
  const started = x.startsAt.getTime() <= now.getTime();
  const ended = (x.endsAt ?? new Date(x.startsAt.getTime() + LIVE_WINDOW)).getTime() < now.getTime();
  if (x.status === "closed") return started ? "past" : "upcoming";
  if (x.status === "running" && !ended) return "live";
  if (started && !ended) return "live";
  return started ? "past" : "upcoming";
}

export type Attention =
  | { kind: "pending"; id: string; name: string; n: number }
  | { kind: "results"; id: string; name: string; n: number }
  | { kind: "closing"; id: string; name: string; at: Date }
  | { kind: "draft"; id: string; name: string };

const label = (x: TournamentView) => (x.category ? `${x.name} · ${x.category}` : x.name);

/** Everything the dashboard shows beyond the event list, in a handful of queries. */
export async function dashboardData(db: DB, organizerId: string | null, mine: TournamentView[], now = new Date()) {
  const ids = mine.map(x => x.id);
  const month = periodRange("month", now);
  const last = periodRange("lastMonth", now);
  const [pending, missing, folio, pom] = await Promise.all([
    pendingCounts(ids),
    ids.length
      ? db.select({ id: s.matches.tournamentId, n: sql<number>`count(*)::int` }).from(s.matches)
        .innerJoin(s.tournaments, eq(s.tournaments.id, s.matches.tournamentId))
        .where(and(inArray(s.matches.tournamentId, ids), isNotNull(s.tournaments.drawPublishedAt), isNotNull(s.matches.teamA),
          isNotNull(s.matches.teamB), isNull(s.matches.winnerTeamId), lt(s.matches.scheduledAt, now)))
        .groupBy(s.matches.tournamentId)
      : [],
    portfolio(db, organizerId),
    rankings(db, last.from, last.to, 1),
  ]);
  const missingBy = new Map(missing.map(r => [r.id, r.n]));

  // the next event: live now, or the soonest one coming up
  const live = mine.filter(x => stageOf(x, now) === "live").sort((a, b) => +a.startsAt - +b.startsAt);
  const coming = mine.filter(x => stageOf(x, now) === "upcoming").sort((a, b) => +a.startsAt - +b.startsAt);
  const next = live[0] ?? coming[0] ?? null;
  let checkIn: { came: number; total: number } | null = null;
  if (next?.playType === "social") {
    const [r] = await db.select({ came: sql<number>`count(*) filter (where ${s.livePlayers.checkedIn})::int`, total: sql<number>`count(*)::int` })
      .from(s.livePlayers).where(eq(s.livePlayers.tournamentId, next.id));
    checkIn = r && r.total > 0 ? r : null;
  }

  const attention: Attention[] = [];
  for (const x of mine) {
    const n = pending.get(x.id) ?? 0;
    if (n) attention.push({ kind: "pending", id: x.id, name: label(x), n });
  }
  for (const x of mine) {
    const n = missingBy.get(x.id) ?? 0;
    if (n) attention.push({ kind: "results", id: x.id, name: label(x), n });
  }
  for (const x of mine) {
    const at = x.applicationsCloseAt;
    if (x.status === "open" && at && at > now && at.getTime() - now.getTime() < 48 * 3600_000) attention.push({ kind: "closing", id: x.id, name: label(x), at });
  }
  for (const x of mine) if (x.status === "draft" && x.startsAt > now) attention.push({ kind: "draft", id: x.id, name: label(x) });

  const key = new Date(month.from!.getTime() + 4 * 3600_000).toISOString().slice(0, 7);
  const m = folio.months.find(r => r.month === key);
  return {
    pending, next, nextLive: !!next && live[0] === next, checkIn, attention,
    month: {
      players: m?.players ?? 0, events: m?.events ?? 0, matches: m?.matches ?? 0,
      returning: m && m.players ? Math.round((m.returning / m.players) * 100) : null,
    },
    pom: pom[0] ?? null,
  };
}
