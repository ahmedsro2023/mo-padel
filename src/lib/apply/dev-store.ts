import { DEMO_ORGANIZER, SEED_APPLICATIONS, SEED_MATCHES, SEED_SLUG_HISTORY, SEED_TOURNAMENTS } from "@/lib/data/seed";
import type { TournamentRecord } from "@/lib/data/types";
import { createMatch, joinMatch, type MatchStore, type OpenMatch } from "@/lib/matches/service";
import { apply, upsertProfile } from "./service";
import { createStore, type Store } from "./store";

export interface Organizer { playerId: string; club: string; approvedAt: Date | null }

/**
 * One process-wide store while there is no database (survives dev hot reloads).
 * Data resets when the server restarts. Replaced by Drizzle once DATABASE_URL is set.
 */
export interface Dev {
  store: Store;
  /** Same objects as store.tournaments, with the display fields. */
  records: Map<string, TournamentRecord>;
  slugHistory: Map<string, string>;
  organizers: Map<string, Organizer>;
  /** tournamentId → share channels (?via=key) */
  channels: Map<string, { label: string; key: string }[]>;
  matches: Map<string, OpenMatch>;
}

const g = globalThis as unknown as { __mpDev?: Dev };

function seed(): Dev {
  const records = new Map(SEED_TOURNAMENTS.map(t => [t.id, { ...t }]));
  const store = createStore({ tournaments: [...records.values()] });
  const dev: Dev = {
    store, records, slugHistory: new Map(Object.entries(SEED_SLUG_HISTORY)), organizers: new Map(),
    channels: new Map([["6d0c6b7a-1f2e-4b3c-9a8d-000000000001", [{ label: "جروب النادي", key: "club-group" }, { label: "انستجرام", key: "insta" }]]]),
    matches: new Map(),
  };

  const org = upsertProfile(store, DEMO_ORGANIZER.phone, { name: DEMO_ORGANIZER.name, rating: 3.5, side: "right" });
  store.players.delete(org.id);
  org.id = DEMO_ORGANIZER.id;
  store.players.set(org.id, org);
  dev.organizers.set(org.id, { playerId: org.id, club: DEMO_ORGANIZER.club, approvedAt: new Date() });

  for (const a of SEED_APPLICATIONS) {
    const p = upsertProfile(store, a.a[0], { name: a.a[1], rating: a.a[2], side: a.a[3] });
    if (a.b) {
      upsertProfile(store, a.b[0], { name: a.b[1], rating: a.b[2], side: a.b[3] });
      apply(store, p.id, { tournamentId: a.tournamentId, mode: "phone", partnerPhone: a.b[0] });
    } else {
      apply(store, p.id, { tournamentId: a.tournamentId, mode: "solo" });
    }
  }
  seedMatches(dev);
  return dev;
}

/** Example open matches a few hours ahead of whenever the server starts. */
function seedMatches(dev: Dev) {
  const ms: MatchStore = { players: dev.store.players, id: dev.store.id, now: dev.store.now, matches: dev.matches };
  const hour = 60 * 60_000;
  for (const m of SEED_MATCHES) {
    const [creator, ...others] = m.players.map(p => upsertProfile(dev.store, p[0], { name: p[1], rating: p[2], side: p[3] }));
    const startsAt = new Date(Math.ceil((Date.now() + m.inHours * hour) / (30 * 60_000)) * 30 * 60_000);
    const r = createMatch(ms, creator!.id, { venue: m.venue, court: m.court, startsAt, levelMin: m.band[0], levelMax: m.band[1], note: "", join: true });
    if (r.ok) for (const p of others) joinMatch(ms, p.id, r.match.id);
  }
}

export function getDev(): Dev {
  g.__mpDev ??= seed();
  if (!g.__mpDev.matches) { // a dev server started before matches existed
    g.__mpDev.matches = new Map();
    seedMatches(g.__mpDev);
  }
  return g.__mpDev;
}

export const getStore = (): Store => getDev().store;
export const getMatchStore = (): MatchStore => {
  const d = getDev();
  return { players: d.store.players, id: d.store.id, now: d.store.now, matches: d.matches };
};
