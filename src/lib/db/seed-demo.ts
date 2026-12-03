import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { apply, decide, upsertProfile } from "@/lib/apply/service";
import { createStore } from "@/lib/apply/store";
import {
  DEMO_ORGANIZER, SEED_APPLICATIONS, SEED_CHANNELS, SEED_MATCHES, SEED_SLUG_HISTORY, SEED_TEAMS, seedTournaments,
  type SeedPlayer,
} from "@/lib/data/seed";
import { createMatch, joinMatch, type MatchStore, type OpenMatch } from "@/lib/matches/service";
import type { DB } from "./client";
import * as R from "./rows";
import * as s from "./schema";
import { persist } from "./uow";

/**
 * Fill an empty database with the Azizi Dubai examples (all flagged `example`).
 * The organizer's password hash comes from DEMO_ORG_PASSWORD_HASH (never stored in the repo).
 */
export async function seedDemoIfEmpty(db: DB) {
  const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(s.tournaments)) as [{ n: number }];
  if (n > 0) return;

  const tournaments = seedTournaments();
  const st = createStore({ tournaments: tournaments.map(R.toApplyTournament) });
  // the organizer has no phone: organizers log in with email + password
  st.players.set(DEMO_ORGANIZER.id, {
    id: DEMO_ORGANIZER.id, phone: null, name: DEMO_ORGANIZER.name, rating: 3.5, side: "both", claimedAt: new Date(), createdAt: new Date(),
  });
  // example players are keyed by a placeholder in the phone column that no real number can match
  const player = (x: SeedPlayer) => upsertProfile(st, x[0], { name: x[1], rating: x[2], side: x[3] });

  for (const [tid, teams] of Object.entries(SEED_TEAMS)) {
    for (const [right, left] of teams) {
      const a = player(right);
      player(left);
      const r = apply(st, a.id, { tournamentId: tid, mode: "phone", partnerPhone: left[0] });
      if (!r.ok) continue;
      for (const e of [...st.entries.values()].filter(x => x.registrationId === r.registrationId && x.status === "pending")) {
        decide(st, DEMO_ORGANIZER.id, e.id, true);
      }
    }
  }
  for (const a of SEED_APPLICATIONS) {
    const pl = player(a.a);
    if (a.b) { player(a.b); apply(st, pl.id, { tournamentId: a.tournamentId, mode: "phone", partnerPhone: a.b[0] }); }
    else apply(st, pl.id, { tournamentId: a.tournamentId, mode: "solo" });
  }

  const ms: MatchStore = { players: st.players, id: randomUUID, now: () => new Date(), matches: new Map<string, OpenMatch>() };
  const halfHour = 30 * 60_000;
  for (const m of SEED_MATCHES) {
    const [creator, ...others] = m.players.map(player);
    const startsAt = new Date(Math.ceil((Date.now() + m.inHours * 3_600_000) / halfHour) * halfHour);
    const r = createMatch(ms, creator!.id, { venue: m.venue, court: m.court, startsAt, levelMin: m.band[0], levelMax: m.band[1], note: "", join: true });
    if (r.ok) {
      r.match.example = true;
      for (const o of others) joinMatch(ms, o.id, r.match.id);
    }
  }

  await db.transaction(async tx => {
    const q = tx as unknown as DB;
    await q.insert(s.players).values([...st.players.values()].map(R.fromPlayer));
    await q.insert(s.organizers).values({
      playerId: DEMO_ORGANIZER.id, club: DEMO_ORGANIZER.club, email: DEMO_ORGANIZER.email,
      passwordHash: process.env.DEMO_ORG_PASSWORD_HASH || null, approvedAt: new Date(),
    });
    await q.insert(s.tournaments).values(tournaments);
    await q.insert(s.tournamentOrganizers).values(tournaments.map(t => ({ tournamentId: t.id, playerId: DEMO_ORGANIZER.id, role: "full" as const })));
    await q.insert(s.slugHistory).values(Object.entries(SEED_SLUG_HISTORY).map(([oldSlug, slug]) => ({
      oldSlug, tournamentId: tournaments.find(t => t.slug === slug)!.id,
    })));
    await q.insert(s.shareChannels).values(Object.entries(SEED_CHANNELS).flatMap(([tournamentId, cs]) => cs.map(c => ({ tournamentId, ...c }))));
    const players = st.players;
    st.players = new Map(); // already inserted above
    await persist(q, st, null);
    st.players = players;
    await q.insert(s.openMatches).values([...ms.matches.values()].map(R.fromMatch));
  });
}
