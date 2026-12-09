"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentOrganizer } from "@/lib/auth/current";
import { takenSlugs } from "@/lib/data/tournaments";
import { venueById } from "@/lib/data/venues";
import { getDb } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { capacity, MAX_ROUNDS, PLANNED_FORMATS } from "@/lib/engine/night";
import { PAIR_FORMATS, parseConfig, type Balance, type SocialFormat } from "@/lib/engine/social";
import { shortCode } from "@/lib/links/short-code";
import { slugify } from "@/lib/links/slug";
import { UTC_OFFSET } from "@/lib/region";

export interface NightDraft {
  name: string;
  category: string;
  venueId: string;
  date: string;
  start: string;
  end: string;
  matchMin: number;
  gapMin: number;
  courts: number;
  description: string;
  players: { name: string; rating: number; playerId: string | null }[];
  format: SocialFormat;
  balance: Balance;
  rounds: number;
  target: number;
  /** pairs as indexes into players */
  pairs: [number, number][];
  /** the schedule the organizer saw, as indexes into players */
  matches: { round: number; court: number; a: [number, number]; b: [number, number] }[];
}

export type NightError = "login" | "name" | "venue" | "time" | "players" | "pairs" | "nothing" | "save";

const mins = (hhmm: string) => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm); return m ? +m[1]! * 60 + +m[2]! : NaN; };

/** Save a night built in the generator: the event, its players and the schedule, then open the live day. */
export async function generateNightAction(d: NightDraft): Promise<{ ok: false; error: NightError }> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "login" };
  const name = d.name.trim().slice(0, 80);
  if (name.length < 3) return { ok: false, error: "name" };
  const place = await venueById(d.venueId, org.organizer.admin ? undefined : org.player.id);
  if (!place) return { ok: false, error: "venue" };
  const startMin = mins(d.start), endMin = mins(d.end);
  const startsAt = new Date(`${d.date}T${d.start}:00${UTC_OFFSET}`);
  const matchMin = Math.round(d.matchMin), gapMin = Math.round(d.gapMin), courts = Math.round(d.courts);
  if (Number.isNaN(+startsAt) || Number.isNaN(startMin) || Number.isNaN(endMin) || !(matchMin >= 5 && matchMin <= 180)
    || !(gapMin >= 0 && gapMin <= 60) || !(courts >= 1 && courts <= 16)) return { ok: false, error: "time" };

  const seen = new Set<string>();
  const players = d.players.slice(0, 64).map(p => ({
    name: String(p.name ?? "").trim().slice(0, 40),
    rating: Math.round(Math.min(7, Math.max(0, Number(p.rating) || 0)) * 10) / 10,
    playerId: typeof p.playerId === "string" && /^[0-9a-f-]{36}$/i.test(p.playerId) && !seen.has(p.playerId) && (seen.add(p.playerId), true) ? p.playerId : null,
  }));
  if (players.length < 4 || players.some(p => p.name.length < 2)) return { ok: false, error: "players" };

  const pairsOn = PAIR_FORMATS.includes(d.format);
  const okIdx = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < players.length;
  const pairs = pairsOn ? d.pairs.filter(p => p.length === 2 && okIdx(p[0]) && okIdx(p[1]) && p[0] !== p[1]) : [];
  if (pairsOn && (pairs.length < 2 || new Set(pairs.flat()).size !== pairs.length * 2)) return { ok: false, error: "pairs" };

  const cap = capacity({ players: players.length, courts, startMin, endMin, matchMin, gapMin, rounds: d.rounds, pairs: pairsOn });
  const rounds = Math.min(cap.rounds, MAX_ROUNDS);
  if (!rounds || !cap.courtsUsed) return { ok: false, error: "nothing" };
  const lastRound = PLANNED_FORMATS.includes(d.format) ? rounds : 1;

  // the schedule must be the one the organizer saw: valid players, nobody twice in a round, courts in range
  const ms = d.matches.filter(m => Number.isInteger(m.round) && m.round >= 1 && m.round <= lastRound && Number.isInteger(m.court) && m.court >= 0 && m.court < courts);
  const byRound = new Map<number, Set<number>>();
  for (const m of ms) {
    const ids = [...m.a, ...m.b];
    const used = byRound.get(m.round) ?? new Set<number>();
    if (!ids.every(okIdx) || new Set(ids).size !== 4 || ids.some(i => used.has(i))) return { ok: false, error: "save" };
    ids.forEach(i => used.add(i));
    byRound.set(m.round, used);
  }
  if (!ms.length) return { ok: false, error: "nothing" };

  const taken = await takenSlugs();
  let slug = slugify(name, startsAt) || "night";
  while (taken.has(slug)) slug = `${slugify(name, startsAt) || "night"}-${shortCode().toLowerCase()}`;
  let endsAt = new Date(`${d.date}T${d.end}:00${UTC_OFFSET}`);
  if (+endsAt <= +startsAt) endsAt = new Date(+endsAt + 86_400_000);
  const courtNames = Array.from({ length: courts }, (_, i) => String(i + 1));
  const id = crypto.randomUUID();
  const db = await getDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(s.tournaments).values({
        id, slug, shortCode: shortCode(), name, startsAt, endsAt, venue: place.name, venueId: place.id,
        levelMin: 0, levelMax: 7, capacity: Math.max(4, players.length), format: "league", approvalMode: "auto",
        coverUrl: place.photoUrl, status: "running", organizerId: org.player.id, playType: "social",
        courts: courtNames, category: d.category.trim().slice(0, 30) || null, description: d.description.trim().slice(0, 1000) || null,
      });
      await tx.insert(s.tournamentOrganizers).values({ tournamentId: id, playerId: org.player.id, role: "full" });
      const rows = await tx.insert(s.livePlayers).values(players.map(p => ({ tournamentId: id, ...p, checkedIn: true })))
        .returning({ id: s.livePlayers.id });
      const pid = rows.map(r => r.id);
      const at = (i: number) => pid[i]!;
      const cfg = parseConfig({
        format: d.format, scoring: "race", target: d.target, courts: courtNames, maxStreak: 0, balance: d.balance,
        pairs: pairs.map(([x, y]) => [at(x), at(y)]),
        plan: { start: startsAt.toISOString(), matchMin, gapMin, rounds },
      });
      await tx.update(s.tournaments).set({ liveConfig: { ...cfg } }).where(eq(s.tournaments.id, id));
      await tx.insert(s.liveMatches).values(ms.map(m => ({
        tournamentId: id, round: m.round, court: m.court, a1: at(m.a[0]), a2: at(m.a[1]), b1: at(m.b[0]), b2: at(m.b[1]),
      })));
      await tx.insert(s.activityLog).values({
        tournamentId: id, actorType: "organizer", actorId: org.player.id, action: "night.generated",
        payload: { format: d.format, players: players.length, rounds, matches: ms.length },
      });
    });
  } catch {
    return { ok: false, error: "save" };
  }
  revalidatePath("/", "layout");
  redirect(`/org/t/${id}/live`);
}
