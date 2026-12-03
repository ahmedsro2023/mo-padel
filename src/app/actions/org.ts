"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDev } from "@/lib/apply/dev-store";
import { decide } from "@/lib/apply/service";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";
import { COVER_CHOICES } from "@/lib/data/photos";
import type { TournamentRecord } from "@/lib/data/types";
import { takenSlugs } from "@/lib/data/tournaments";
import { checkSlug, slugify, type SlugCheck } from "@/lib/links/slug";
import { shortCode } from "@/lib/links/short-code";
import { createTournamentSchema, suggestFormat } from "@/lib/validation";

/** Any logged-in player can become an organizer. In production the first tournament waits for admin review. */
export async function becomeOrganizer(club: string): Promise<{ ok: true } | { ok: false; error: "login" | "club" }> {
  const me = await currentPlayer();
  if (!me) return { ok: false, error: "login" };
  const c = club.trim();
  if (c.length < 2 || c.length > 60) return { ok: false, error: "club" };
  const d = getDev();
  if (!d.organizers.has(me.id)) d.organizers.set(me.id, { playerId: me.id, club: c, approvedAt: new Date() });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Live slug suggestion + availability while the organizer types the name. */
export async function suggestSlug(name: string, startsAt: string): Promise<{ slug: string; check: SlugCheck }> {
  const slug = slugify(name, startsAt ? new Date(startsAt) : undefined);
  return { slug, check: checkSlug(slug, await takenSlugs()) };
}

export async function checkSlugAction(slug: string): Promise<SlugCheck> {
  return checkSlug(slug, await takenSlugs());
}

export interface CreateDraft {
  name: string; slug: string; startsAt: string; venue: string; levelMin: number; levelMax: number;
  teamCap: number | null; capacity: number; matchFormat: "oneSet" | "bo3"; approvalMode: "auto" | "manual";
  prize?: string; coverIndex: number;
}

export type CreateResult = { ok: false; error: "login" | "slug" | "invalid"; field?: string; check?: SlugCheck };

export async function createTournament(d: CreateDraft): Promise<CreateResult> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "login" };
  const check = checkSlug(d.slug, await takenSlugs());
  if (!check.ok) return { ok: false, error: "slug", check };
  const parsed = createTournamentSchema.safeParse({
    ...d, startsAt: new Date(d.startsAt), format: suggestFormat(d.capacity), prize: d.prize || undefined,
  });
  if (!parsed.success) return { ok: false, error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const v = parsed.data;
  const dev = getDev();
  const rec: TournamentRecord = {
    id: crypto.randomUUID(), slug: v.slug, shortCode: shortCode(), name: v.name, startsAt: v.startsAt, venue: v.venue,
    levelMin: v.levelMin, levelMax: v.levelMax, teamCap: v.teamCap, capacity: v.capacity, format: v.format,
    matchFormat: v.matchFormat, approvalMode: v.approvalMode, applicationsCloseAt: null, featured: false,
    prize: v.prize ?? null, coverUrl: COVER_CHOICES[d.coverIndex] ?? COVER_CHOICES[0]!, status: "open",
    createdAt: new Date(), baseTeams: 0, organizerId: org.player.id, organizerName: org.player.name,
  };
  dev.records.set(rec.id, rec);
  dev.store.tournaments.set(rec.id, rec);
  dev.store.activity.push({
    id: crypto.randomUUID(), tournamentId: rec.id, actorType: "organizer", actorId: org.player.id,
    action: "tournament.created", payload: { slug: rec.slug }, createdAt: new Date(),
  });
  revalidatePath("/", "layout");
  redirect(`/org/t/${rec.id}?created=1`);
}

async function ownTournament(tournamentId: string) {
  const org = await currentOrganizer();
  const rec = getDev().records.get(tournamentId);
  return org && rec && rec.organizerId === org.player.id ? { org, rec } : null;
}

export async function decideAction(tournamentId: string, entryId: string, approve: boolean) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const, error: "forbidden" as const };
  const e = getDev().store.entries.get(entryId);
  if (!e || e.tournamentId !== tournamentId) return { ok: false as const, error: "not_found" as const };
  const r = decide(getDev().store, own.org.player.id, entryId, approve);
  revalidatePath(`/org/t/${tournamentId}`);
  revalidatePath(`/t/${own.rec.slug}`);
  return r;
}

export async function addChannel(tournamentId: string, label: string) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const };
  const l = label.trim().slice(0, 40);
  if (!l) return { ok: false as const };
  const d = getDev();
  const list = d.channels.get(tournamentId) ?? [];
  const key = slugify(l) || `ch${list.length + 1}`;
  if (!list.some(c => c.key === key)) list.push({ label: l, key });
  d.channels.set(tournamentId, list);
  revalidatePath(`/org/t/${tournamentId}`);
  return { ok: true as const };
}
