import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { apply, decide, upsertProfile } from "@/lib/apply/service";
import { createStore } from "@/lib/apply/store";
import {
  DEMO_ORGANIZER, SEED_APPLICATIONS, SEED_CHANNELS, SEED_MATCHES, SEED_SLUG_HISTORY, SEED_TEAMS, SEED_VENUES, seedTournaments,
  type SeedPlayer,
} from "@/lib/data/seed";
import { createMatch, joinMatch, type MatchStore, type OpenMatch } from "@/lib/matches/service";
import type { DB } from "./client";
import * as R from "./rows";
import * as s from "./schema";
import { persist } from "./uow";

/**
 * First start of a brand-new database only (no tournaments and no organizer yet).
 * Once an organizer exists, removing the examples never brings them back by itself.
 * Two server instances may start together: the loser hits the unique keys and simply stops.
 */
export async function seedDemoIfEmpty(db: DB) {
  const [{ t, o }] = (await db.select({
    t: sql<number>`(select count(*)::int from ${s.tournaments})`,
    o: sql<number>`(select count(*)::int from ${s.organizers})`,
  }).from(sql`(select 1) as one`)) as [{ t: number; o: number }];
  if (t > 0 || o > 0) return;
  try {
    await insertExamples(db);
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code !== "23505") throw e; // another instance loaded them first
  }
}

export async function exampleCounts(db: DB): Promise<{ tournaments: number; matches: number; players: number }> {
  const res = await db.execute(sql`select
    (select count(*)::int from ${s.tournaments} where example) as tournaments,
    (select count(*)::int from ${s.openMatches} where example) as matches,
    (select count(*)::int from ${s.players} where phone like 'example:%') as players`);
  // postgres-js returns the rows; PGlite wraps them in { rows }
  const rows = ("rows" in res ? res.rows : res) as { tournaments: number; matches: number; players: number }[];
  return rows[0]!;
}

/**
 * Add the Azizi Dubai examples (all flagged `example`), unless some are already there.
 * The organizer's password hash comes from DEMO_ORG_PASSWORD_HASH (never stored in the repo).
 */
export async function insertExamples(db: DB): Promise<boolean> {
  const [{ e }] = (await db.select({ e: sql<number>`count(*)::int` }).from(s.tournaments).where(sql`${s.tournaments.example}`)) as [{ e: number }];
  if (e > 0) return false;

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
      const b = player(left);
      if (st.tournaments.get(tid)?.playType === "social") {
        // social: everyone signs up alone
        for (const x of [a, b]) apply(st, x.id, { tournamentId: tid, mode: "solo" });
        continue;
      }
      const r = apply(st, a.id, { tournamentId: tid, mode: "phone", partnerPhone: left[0], agreedRules: true });
      if (!r.ok) continue;
      for (const e of [...st.entries.values()].filter(x => x.registrationId === r.registrationId && x.status === "pending")) {
        decide(st, DEMO_ORGANIZER.id, e.id, true);
      }
    }
  }
  for (const a of SEED_APPLICATIONS) {
    const pl = player(a.a);
    if (a.b) { player(a.b); apply(st, pl.id, { tournamentId: a.tournamentId, mode: "phone", partnerPhone: a.b[0], agreedRules: true }); }
    else apply(st, pl.id, { tournamentId: a.tournamentId, mode: "solo", agreedRules: true });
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
    // the organizer account may already exist (examples removed and loaded again): keep it as is
    await q.insert(s.players).values([...st.players.values()].map(R.fromPlayer)).onConflictDoNothing();
    await q.insert(s.organizers).values({
      playerId: DEMO_ORGANIZER.id, club: DEMO_ORGANIZER.club, email: DEMO_ORGANIZER.email,
      passwordHash: process.env.DEMO_ORG_PASSWORD_HASH || null, approvedAt: new Date(), isAdmin: true,
    }).onConflictDoNothing();
    // Mo logs in on the same page as players, with the email (or a phone added later) and the password
    await q.update(s.players).set({ email: DEMO_ORGANIZER.email, passwordHash: process.env.DEMO_ORG_PASSWORD_HASH || null })
      .where(sql`${s.players.id} = ${DEMO_ORGANIZER.id} and ${s.players.passwordHash} is null`);
    // the organizer's saved places stay when examples are removed, so they may already be there
    await q.insert(s.venues).values(SEED_VENUES.map(v => ({
      id: v.id, organizerId: DEMO_ORGANIZER.id, name: v.name, area: v.area, mapUrl: v.mapUrl,
    }))).onConflictDoNothing();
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
  return true;
}

/** Delete every example tournament, match and example player, with everything attached to them. */
export async function removeExamples(db: DB) {
  await db.transaction(async tx => {
    const ids = sql`(select id from ${s.tournaments} where example)`;
    // children before parents: invites → matches → teams → entries → registrations …
    for (const t of [s.liveMatches, s.livePlayers, s.activityLog, s.invites, s.matches, s.teams, s.entries, s.registrations, s.shareChannels, s.slugHistory,
      s.tournamentOrganizers, s.linkEvents, s.groups]) {
      await tx.execute(sql`delete from ${t} where tournament_id in ${ids}`);
    }
    await tx.execute(sql`delete from ${s.tournaments} where example`);
    await tx.execute(sql`delete from ${s.openMatches} where example`);
    // example players that nothing real points to any more
    await tx.execute(sql`delete from ${s.players} p where p.phone like 'example:%'
      and not exists (select 1 from ${s.entries} e where e.player_id = p.id)
      and not exists (select 1 from ${s.teams} t where t.right_player_id = p.id or t.left_player_id = p.id)`);
  });
}
