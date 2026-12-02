import { SEED_SLUG_HISTORY, SEED_TEAMS, SEED_TOURNAMENTS } from "./seed";
import type { SlugLookup, TeamView, TournamentStatus, TournamentView } from "./types";

/**
 * Read side for public pages. Backed by seed data for now; the Supabase/Drizzle
 * implementation replaces these bodies and keeps the signatures.
 */
const PUBLIC: TournamentStatus[] = ["open", "running", "closed"];

export async function listTournaments(status?: TournamentStatus): Promise<TournamentView[]> {
  const order: Record<string, number> = { running: 0, open: 1, closed: 2 };
  return SEED_TOURNAMENTS
    .filter(t => PUBLIC.includes(t.status) && (!status || t.status === status))
    .sort((a, b) => order[a.status]! - order[b.status]! || +a.startsAt - +b.startsAt);
}

export async function listFeatured(): Promise<TournamentView[]> {
  return (await listTournaments()).filter(t => t.featured && t.status !== "closed");
}

/** Drafts are reachable by link too (teaser), so they're included here. */
export async function findBySlug(slug: string): Promise<SlugLookup> {
  const tournament = SEED_TOURNAMENTS.find(t => t.slug === slug);
  if (tournament) return { kind: "found", tournament };
  const moved = SEED_SLUG_HISTORY[slug];
  return moved ? { kind: "moved", slug: moved } : { kind: "missing" };
}

export async function findSlugByShortCode(code: string): Promise<string | null> {
  return SEED_TOURNAMENTS.find(t => t.shortCode === code)?.slug ?? null;
}

export async function listTeams(tournamentId: string): Promise<TeamView[]> {
  return SEED_TEAMS[tournamentId] ?? [];
}

export async function takenSlugs(): Promise<Set<string>> {
  return new Set([...SEED_TOURNAMENTS.map(t => t.slug), ...Object.keys(SEED_SLUG_HISTORY)]);
}
