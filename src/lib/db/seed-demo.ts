import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { apply, decide, upsertProfile } from "@/lib/apply/service";
import { createStore } from "@/lib/apply/store";
import {
  SEED_APPLICATIONS, SEED_CHANNELS, SEED_MATCHES, SEED_ORGANIZERS, SEED_SLUG_HISTORY, SEED_TEAMS, SEED_TOURNAMENTS,
} from "@/lib/data/seed";
import { createMatch, joinMatch, type MatchStore, type OpenMatch } from "@/lib/matches/service";
import type { DB } from "./client";
import * as R from "./rows";
import * as s from "./schema";
import { persist } from "./uow";

/** Fill an empty database with the demo tournaments, teams, applications and open matches. */
export async function seedDemoIfEmpty(db: DB) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.tournaments) as [{ n: number }];
  if (n > 0) return;

  const st = createStore({ tournaments: SEED_TOURNAMENTS.map(R.toApplyTournament) });
  for (const o of SEED_ORGANIZERS) {
    st.players.set(o.id, { id: o.id, phone: o.phone, name: o.name, rating: 3.5, side: "right", claimedAt: new Date(), createdAt: new Date() });
  }
  const player = (p: [string, string, number, "right" | "left" | "both"]) => upsertProfile(st, p[0], { name: p[1], rating: p[2], side: p[3] });

  // confirmed demo teams: applied as a pair, then approved by the organizer
  for (const [tid, teams] of Object.entries(SEED_TEAMS)) {
    const orgId = SEED_TOURNAMENTS.find(t => t.id === tid)!.organizerId!;
    for (const [right, left] of teams) {
      const a = player(right);
      player(left);
      const r = apply(st, a.id, { tournamentId: tid, mode: "phone", partnerPhone: left[0] });
      if (!r.ok) continue;
      for (const e of [...st.entries.values()].filter(x => x.registrationId === r.registrationId && x.status === "pending")) {
        decide(st, orgId, e.id, true);
      }
    }
  }
  for (const a of SEED_APPLICATIONS) {
    const p = player(a.a);
    if (a.b) { player(a.b); apply(st, p.id, { tournamentId: a.tournamentId, mode: "phone", partnerPhone: a.b[0] }); }
    else apply(st, p.id, { tournamentId: a.tournamentId, mode: "solo" });
  }

  const ms: MatchStore = { players: st.players, id: randomUUID, now: () => new Date(), matches: new Map<string, OpenMatch>() };
  const halfHour = 30 * 60_000;
  for (const m of SEED_MATCHES) {
    const [creator, ...others] = m.players.map(player);
    const startsAt = new Date(Math.ceil((Date.now() + m.inHours * 3_600_000) / halfHour) * halfHour);
    const r = createMatch(ms, creator!.id, { venue: m.venue, court: m.court, startsAt, levelMin: m.band[0], levelMax: m.band[1], note: "", join: true });
    if (r.ok) for (const o of others) joinMatch(ms, o.id, r.match.id);
  }

  await db.transaction(async tx => {
    const q = tx as unknown as DB;
    await q.insert(s.players).values([...st.players.values()].map(R.fromPlayer));
    await q.insert(s.organizers).values(SEED_ORGANIZERS.map(o => ({ playerId: o.id, club: o.club, approvedAt: new Date() })));
    await q.insert(s.tournaments).values(SEED_TOURNAMENTS);
    await q.insert(s.tournamentOrganizers).values(SEED_TOURNAMENTS.map(t => ({ tournamentId: t.id, playerId: t.organizerId!, role: "full" as const })));
    await q.insert(s.slugHistory).values(Object.entries(SEED_SLUG_HISTORY).map(([oldSlug, slug]) => ({
      oldSlug, tournamentId: SEED_TOURNAMENTS.find(t => t.slug === slug)!.id,
    })));
    await q.insert(s.shareChannels).values(Object.entries(SEED_CHANNELS).flatMap(([tournamentId, cs]) => cs.map(c => ({ tournamentId, ...c }))));
    // players already inserted above: persist only the rest
    const players = st.players;
    st.players = new Map();
    await persist(q, st, null);
    st.players = players;
    await q.insert(s.openMatches).values([...ms.matches.values()].map(R.fromMatch));
  });
}
