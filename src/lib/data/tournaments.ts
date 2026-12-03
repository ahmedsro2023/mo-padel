import { getDev } from "@/lib/apply/dev-store";
import { applicationWarnings, type Warning } from "@/lib/apply/rules";
import { confirmedTeams } from "@/lib/apply/service";
import { SEED_TEAMS } from "./seed";
import type { SlugLookup, TeamView, TournamentRecord, TournamentStatus, TournamentView } from "./types";

/**
 * Read side for pages. Backed by the dev store for now; the Supabase/Drizzle
 * implementation replaces these bodies and keeps the signatures.
 */
const PUBLIC: TournamentStatus[] = ["open", "running", "closed"];

const live = (t: TournamentRecord): TournamentView => ({ ...t, confirmedTeams: confirmedTeams(getDev().store, t.id) });
const all = () => [...getDev().records.values()];

export interface ListFilter {
  status?: TournamentStatus;
  /** a rating the tournament range must include */
  level?: number;
}

export async function listTournaments(f: ListFilter = {}): Promise<TournamentView[]> {
  const order: Record<string, number> = { running: 0, open: 1, closed: 2 };
  return all()
    .filter(t => PUBLIC.includes(t.status) && (!f.status || t.status === f.status))
    .filter(t => f.level == null || (f.level >= t.levelMin && f.level <= t.levelMax + 0.05))
    .sort((a, b) => order[a.status]! - order[b.status]! || +a.startsAt - +b.startsAt)
    .map(live);
}

export async function listFeatured(): Promise<TournamentView[]> {
  return (await listTournaments()).filter(t => t.featured && t.status !== "closed");
}

export async function listByOrganizer(organizerId: string): Promise<TournamentView[]> {
  return all().filter(t => t.organizerId === organizerId).sort((a, b) => +b.createdAt - +a.createdAt).map(live);
}

export async function findById(id: string): Promise<TournamentView | null> {
  const t = getDev().records.get(id);
  return t ? live(t) : null;
}

/** Drafts are reachable by link too (teaser), so they're included here. */
export async function findBySlug(slug: string): Promise<SlugLookup> {
  const tournament = all().find(t => t.slug === slug);
  if (tournament) return { kind: "found", tournament: live(tournament) };
  const moved = getDev().slugHistory.get(slug);
  return moved ? { kind: "moved", slug: moved } : { kind: "missing" };
}

export async function findSlugByShortCode(code: string): Promise<string | null> {
  return all().find(t => t.shortCode === code)?.slug ?? null;
}

/** Confirmed teams, newest applications first, then the seed list. */
export async function listTeams(tournamentId: string): Promise<TeamView[]> {
  const s = getDev().store;
  const fromStore = [...s.teams.values()]
    .filter(t => t.tournamentId === tournamentId && t.status === "in")
    .reverse()
    .map(t => {
      const r = s.players.get(t.rightPlayerId)!;
      const l = s.players.get(t.leftPlayerId)!;
      return { id: t.id, right: { name: r.name, rating: r.rating }, left: { name: l.name, rating: l.rating } };
    });
  return [...fromStore, ...(SEED_TEAMS[tournamentId] ?? [])];
}

export interface RequestView {
  entryId: string;
  status: "pending" | "approved" | "rejected";
  player: { name: string; rating: number; side: "right" | "left" | "both" };
  partner: { name: string; rating: number } | null;
  /** tournaments this player applied to before */
  history: number;
  warnings: Warning[];
}

/** Every decision-relevant entry for the organizer, waiting ones first. */
export async function listRequests(tournamentId: string): Promise<RequestView[]> {
  const s = getDev().store;
  const t = s.tournaments.get(tournamentId);
  if (!t) return [];
  const entries = [...s.entries.values()].filter(e => e.tournamentId === tournamentId && e.status !== "withdrawn");
  return entries
    .map(e => {
      const p = s.players.get(e.playerId)!;
      const pe = entries.find(o => o.registrationId === e.registrationId && o.id !== e.id && o.status !== "rejected");
      const partner = pe ? s.players.get(pe.playerId)! : null;
      const history = new Set([...s.entries.values()].filter(o => o.playerId === p.id && o.tournamentId !== tournamentId).map(o => o.tournamentId)).size;
      return {
        entryId: e.id, status: e.status as RequestView["status"],
        player: { name: p.name, rating: p.rating, side: p.side },
        partner: partner ? { name: partner.name, rating: partner.rating } : null,
        history, warnings: applicationWarnings(p, partner, t),
      };
    })
    .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
}

export async function pendingCount(tournamentId: string): Promise<number> {
  return [...getDev().store.entries.values()].filter(e => e.tournamentId === tournamentId && e.status === "pending").length;
}

export async function takenSlugs(): Promise<Set<string>> {
  const d = getDev();
  return new Set([...all().map(t => t.slug), ...d.slugHistory.keys()]);
}

export async function siteStats() {
  const d = getDev();
  const ts = all();
  return {
    tournaments: ts.length,
    players: d.store.players.size + ts.reduce((n, t) => n + t.baseTeams * 2, 0),
    clubs: new Set(ts.map(t => t.venue)).size,
  };
}
