import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { applicationWarnings, type Warning } from "@/lib/apply/rules";
import { getDb } from "@/lib/db/client";
import { toApplyTournament } from "@/lib/db/rows";
import * as s from "@/lib/db/schema";
import { examplesHidden } from "@/lib/examples";
import type { SlugLookup, TeamView, TournamentStatus, TournamentView } from "./types";

/** Read side for pages, straight from Postgres. */

const confirmed = sql<number>`(${s.tournaments.offlineTeams} + (select count(*) from ${s.teams} where ${s.teams.tournamentId} = ${s.tournaments.id} and ${s.teams.status} = 'in'))::int`;

/** social: players taking part (each signs up alone; offline teams count as 2) */
const players = sql<number>`(${s.tournaments.offlineTeams} * 2 + (select count(*) from ${s.entries} where ${s.entries.tournamentId} = ${s.tournaments.id} and ${s.entries.status} = 'approved'))::int`;

/** The event's places (main first) with their map links, for the WhatsApp message. */
const places = sql<{ name: string; map: string | null }[]>`(select coalesce(json_agg(json_build_object('name', v.name, 'map', v.map_url)
  order by array_position(array[${s.tournaments.venueId}] || ${s.tournaments.extraVenueIds}, v.id)), '[]'::json)
  from ${s.venues} v where v.id = ${s.tournaments.venueId} or v.id = any(${s.tournaments.extraVenueIds}))`;

async function selectViews(where?: ReturnType<typeof and>, order: "start" | "created" = "start"): Promise<TournamentView[]> {
  const db = await getDb();
  const rows = await db
    .select({ t: s.tournaments, organizerName: sql<string>`coalesce(${s.players.name}, '')`, organizerTemplates: s.organizers.messageTemplates, confirmedTeams: confirmed, confirmedPlayers: players, places })
    .from(s.tournaments)
    .leftJoin(s.players, eq(s.players.id, s.tournaments.organizerId))
    .leftJoin(s.organizers, eq(s.organizers.playerId, s.tournaments.organizerId))
    .where(where)
    .orderBy(order === "start" ? asc(s.tournaments.startsAt) : desc(s.tournaments.createdAt));
  return rows.map(r => ({ ...r.t, organizerName: r.organizerName, organizerTemplates: r.organizerTemplates, confirmedTeams: r.confirmedTeams, confirmedPlayers: r.confirmedPlayers, places: r.places ?? [] }));
}

export interface ListFilter {
  status?: TournamentStatus;
  /** a rating the tournament range must include */
  level?: number;
}

export async function listTournaments(f: ListFilter = {}): Promise<TournamentView[]> {
  const order: Record<string, number> = { running: 0, open: 1, closed: 2 };
  const rows = await selectViews(and(
    inArray(s.tournaments.status, f.status ? [f.status] : ["open", "running", "closed"]),
    examplesHidden() ? eq(s.tournaments.example, false) : undefined,
    eq(s.tournaments.isPrivate, false),
    f.level == null ? undefined : and(sql`${s.tournaments.levelMin} <= ${f.level}`, sql`${s.tournaments.levelMax} + 0.05 >= ${f.level}`),
  ));
  return rows.sort((a, b) => order[a.status]! - order[b.status]! || +a.startsAt - +b.startsAt);
}

export async function listFeatured(): Promise<TournamentView[]> {
  return (await listTournaments()).filter(t => t.featured && t.status !== "closed");
}

export async function listByOrganizer(organizerId: string): Promise<TournamentView[]> {
  return selectViews(and(eq(s.tournaments.organizerId, organizerId)), "created");
}

export async function findById(id: string): Promise<TournamentView | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await selectViews(and(eq(s.tournaments.id, id))))[0] ?? null;
}

/** Drafts are reachable by link too (teaser), so they're included here. */
export async function findBySlug(slug: string): Promise<SlugLookup> {
  const [t] = await selectViews(and(eq(s.tournaments.slug, slug)));
  if (t) return { kind: "found", tournament: t };
  const db = await getDb();
  const [moved] = await db.select({ slug: s.tournaments.slug }).from(s.slugHistory)
    .innerJoin(s.tournaments, eq(s.tournaments.id, s.slugHistory.tournamentId)).where(eq(s.slugHistory.oldSlug, slug));
  return moved ? { kind: "moved", slug: moved.slug } : { kind: "missing" };
}

export async function findSlugByShortCode(code: string): Promise<string | null> {
  const db = await getDb();
  const [r] = await db.select({ slug: s.tournaments.slug }).from(s.tournaments).where(eq(s.tournaments.shortCode, code));
  return r?.slug ?? null;
}

/** Confirmed teams, newest first. */
export async function listTeams(tournamentId: string): Promise<TeamView[]> {
  const db = await getDb();
  const rows = await db.execute(sql`
    select t.id, r.name as rname, r.rating as rrating, l.name as lname, l.rating as lrating
    from ${s.teams} t join ${s.players} r on r.id = t.right_player_id join ${s.players} l on l.id = t.left_player_id
    where t.tournament_id = ${tournamentId} and t.status = 'in' order by t.created_at desc`);
  const list = ("rows" in rows ? rows.rows : rows) as { id: string; rname: string; rrating: string; lname: string; lrating: string }[];
  return list.map(x => ({ id: x.id, right: { name: x.rname, rating: Number(x.rrating) }, left: { name: x.lname, rating: Number(x.lrating) } }));
}

export interface RequestView {
  entryId: string;
  status: "pending" | "approved" | "rejected";
  player: { name: string; rating: number; side: "right" | "left" | "both"; phone: string | null };
  partner: { name: string; rating: number } | null;
  /** tournaments this player applied to before */
  history: number;
  warnings: Warning[];
}

/** Every decision-relevant entry for the organizer, waiting ones first. */
export async function listRequests(tournamentId: string): Promise<RequestView[]> {
  const db = await getDb();
  const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  if (!t) return [];
  const at = toApplyTournament(t);
  const entries = await db.select({ e: s.entries, p: s.players }).from(s.entries)
    .innerJoin(s.players, eq(s.players.id, s.entries.playerId))
    .where(and(eq(s.entries.tournamentId, tournamentId), ne(s.entries.status, "withdrawn")))
    .orderBy(asc(s.entries.createdAt));
  const ids = [...new Set(entries.map(x => x.p.id))];
  const hist = ids.length ? await db.select({ playerId: s.entries.playerId, n: sql<number>`count(distinct ${s.entries.tournamentId})::int` })
    .from(s.entries).where(and(inArray(s.entries.playerId, ids), ne(s.entries.tournamentId, tournamentId))).groupBy(s.entries.playerId) : [];
  const histOf = new Map(hist.map(h => [h.playerId, h.n]));
  return entries
    .map(({ e, p }) => {
      const pe = entries.find(o => o.e.registrationId === e.registrationId && o.e.id !== e.id && o.e.status !== "rejected");
      const partner = pe?.p ?? null;
      return {
        entryId: e.id, status: e.status as RequestView["status"],
        player: { name: p.name, rating: p.rating, side: p.side, phone: p.phone },
        partner: partner ? { name: partner.name, rating: partner.rating } : null,
        history: histOf.get(p.id) ?? 0,
        warnings: applicationWarnings(p, partner, at),
      };
    })
    .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
}

/** Pending requests for several tournaments in one query. */
export async function pendingCounts(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const db = await getDb();
  const rows = await db.select({ id: s.entries.tournamentId, n: sql<number>`count(*)::int` }).from(s.entries)
    .where(and(inArray(s.entries.tournamentId, ids), eq(s.entries.status, "pending"))).groupBy(s.entries.tournamentId);
  return new Map(rows.map(r => [r.id, r.n]));
}

export async function takenSlugs(): Promise<Set<string>> {
  const db = await getDb();
  const [a, b] = await Promise.all([
    db.select({ x: s.tournaments.slug }).from(s.tournaments),
    db.select({ x: s.slugHistory.oldSlug }).from(s.slugHistory),
  ]);
  return new Set([...a, ...b].map(r => r.x));
}

export async function channelsOf(tournamentId: string) {
  const db = await getDb();
  return db.select({ label: s.shareChannels.label, key: s.shareChannels.key }).from(s.shareChannels)
    .where(eq(s.shareChannels.tournamentId, tournamentId)).orderBy(asc(s.shareChannels.createdAt));
}

export async function siteStats() {
  const db = await getDb();
  const [r] = await db.select({
    tournaments: sql<number>`(select count(*) from ${s.tournaments})::int`,
    // accounts that actually exist (players added outside the app are not counted)
    players: sql<number>`(select count(*) from ${s.players})::int`,
    clubs: sql<number>`(select count(distinct ${s.tournaments.venue}) from ${s.tournaments})::int`,
  }).from(sql`(select 1) as one`);
  return r!;
}

/** Admin: every tournament, newest first. */
export async function listAllTournaments(): Promise<TournamentView[]> {
  return selectViews(undefined, "created");
}

/** The categories of one event (same series), earliest first. Drafts only for the organizer's views. */
export async function seriesOf(seriesId: string | null, withDrafts = false): Promise<TournamentView[]> {
  if (!seriesId) return [];
  const rows = await selectViews(and(eq(s.tournaments.seriesId, seriesId)));
  return rows.filter(r => withDrafts || r.status !== "draft").sort((a, b) => +a.startsAt - +b.startsAt);
}
