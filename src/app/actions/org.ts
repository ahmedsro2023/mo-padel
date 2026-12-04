"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decide } from "@/lib/apply/service";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { COVER_CHOICES } from "@/lib/data/photos";
import { channelsOf, findById, takenSlugs } from "@/lib/data/tournaments";
import { venueById, type Venue, venuesByIds } from "@/lib/data/venues";
import { RULES_MAX } from "@/content/padel-rules";
import { getDb } from "@/lib/db/client";
import { and, eq, sql } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { writeTournament } from "@/lib/db/uow";
import { checkSlug, slugify, type SlugCheck } from "@/lib/links/slug";
import { shortCode } from "@/lib/links/short-code";
import { cleanTemplates, TEMPLATE_MAX } from "@/lib/links/templates";
import { createTournamentSchema, suggestFormat } from "@/lib/validation";
import { eventExtras } from "@/lib/data/event-extras";
import { SHARE_MESSAGE_MAX } from "@/lib/links/share";

/** Live slug suggestion + availability while the organizer types the name. */
export async function suggestSlug(name: string, startsAt: string): Promise<{ slug: string; check: SlugCheck }> {
  const slug = slugify(name, startsAt ? new Date(startsAt) : undefined);
  return { slug, check: checkSlug(slug, await takenSlugs()) };
}

export async function checkSlugAction(slug: string): Promise<SlugCheck> {
  return checkSlug(slug, await takenSlugs());
}

export interface CreateDraft {
  name: string; slug: string; startsAt: string; venueId: string; levelMin: number; levelMax: number;
  teamCap: number | null; capacity: number; matchFormat: "oneSet" | "bo3"; approvalMode: "auto" | "manual";
  playType: "social" | "competition"; rules: string;
  /** -1 = the place's court photo */
  prize?: string; coverIndex: number;
  league?: boolean; description?: string;
  /** full ISO times, or "" */
  endsAt?: string; closesAt?: string;
  isPrivate?: boolean; courts?: string[]; category?: string; socialEntry?: "solo" | "pairs" | "both";
  /** save without publishing */
  draft?: boolean;
  /** custom WhatsApp message, "" = organizer template or default */
  shareMessage?: string;
  /** more saved places for an event played across several clubs */
  extraVenueIds?: string[];
}


export type CreateResult = { ok: false; error: "login" | "slug" | "invalid"; field?: string; check?: SlugCheck };

const MAX_PHOTO = 900_000;
/** JPEG or WebP, checked by the first bytes (not by what the browser says). */
function photoMime(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
const httpsUrl = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" ? x.toString() : null; } catch { return null; } };

export type VenueResult = { ok: true; venue: Venue } | { ok: false; error: "login" | "name" | "taken" | "map" | "photo" };

/**
 * Save a new place (or a new court photo for one): name, area, map link and an optional photo,
 * already resized in the browser. It is offered again in every tournament the organizer creates.
 */
export async function saveVenueAction(form: FormData): Promise<VenueResult> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "login" };
  const id = String(form.get("id") ?? "") || null;
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const area = String(form.get("area") ?? "").trim().slice(0, 60);
  const mapRaw = String(form.get("mapUrl") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "name" };
  const mapUrl = mapRaw ? httpsUrl(mapRaw) : null;
  if (mapRaw && !mapUrl) return { ok: false, error: "map" };

  let photo: { mime: string; data: Buffer; width: number; height: number } | null = null;
  const file = form.get("photo");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PHOTO) return { ok: false, error: "photo" };
    const data = Buffer.from(await file.arrayBuffer());
    const mime = photoMime(data);
    const width = Math.round(Number(form.get("width"))), height = Math.round(Number(form.get("height")));
    if (!mime || !(width > 0 && width <= 4000 && height > 0 && height <= 4000)) return { ok: false, error: "photo" };
    photo = { mime, data, width, height };
  }

  const db = await getDb();
  const owner = org.player.id;
  if (id && !(await venueById(id, owner))) return { ok: false, error: "name" };
  const clash = await db.select({ id: s.venues.id }).from(s.venues)
    .where(and(eq(s.venues.organizerId, owner), sql`lower(${s.venues.name}) = ${name.toLowerCase()}`));
  if (clash.some(c => c.id !== id)) return { ok: false, error: "taken" };

  const venueId = await db.transaction(async tx => {
    let photoId: string | undefined;
    if (photo) {
      const [p] = await tx.insert(s.venuePhotos).values({ organizerId: owner, ...photo }).returning({ id: s.venuePhotos.id });
      photoId = p!.id;
    }
    if (id) {
      await tx.update(s.venues).set({ name, area, mapUrl, ...(photoId ? { photoId } : {}) }).where(eq(s.venues.id, id));
      return id;
    }
    const [v] = await tx.insert(s.venues).values({ organizerId: owner, name, area, mapUrl, photoId: photoId ?? null })
      .returning({ id: s.venues.id });
    return v!.id;
  });
  revalidatePath("/org/new");
  return { ok: true, venue: (await venueById(venueId, owner))! };
}

export async function createTournament(d: CreateDraft): Promise<CreateResult> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "login" };
  const check = checkSlug(d.slug, await takenSlugs());
  if (!check.ok) return { ok: false, error: "slug", check };
  const place = await venueById(d.venueId, org.player.id);
  if (!place) return { ok: false, error: "invalid", field: "venue" };
  const social = d.playType === "social";
  const extra = (await venuesByIds((d.extraVenueIds ?? []).slice(0, 8), org.player.id)).filter(v => v.id !== place.id);
  const venueName = [place.name, ...extra.map(v => v.name)].join(" + ").slice(0, 200);
  const parsed = createTournamentSchema.safeParse({
    ...d, venue: venueName, startsAt: new Date(d.startsAt), format: d.league && !social ? "league" : suggestFormat(d.capacity), prize: d.prize || undefined,
    // social: no levels, no approvals, no rules
    ...(social ? { levelMin: 0, levelMax: 7, teamCap: null, approvalMode: "auto" } : {}),
  });
  if (!parsed.success) return { ok: false, error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const v = parsed.data;
  const { closesBad, ...extras } = eventExtras(d, v.startsAt);
  if (closesBad) return { ok: false, error: "invalid", field: "closesAt" };
  const rules = social ? null : d.rules.trim().slice(0, RULES_MAX) || null;
  const shareMessage = (d.shareMessage ?? "").trim();
  if (shareMessage.length > SHARE_MESSAGE_MAX) return { ok: false, error: "invalid", field: "shareMessage" };
  const cover = d.coverIndex === -1 && place.photoUrl ? place.photoUrl : COVER_CHOICES[d.coverIndex] ?? COVER_CHOICES[0]!;
  const id = crypto.randomUUID();
  const db = await getDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(s.tournaments).values({
        id, slug: v.slug, shortCode: shortCode(), name: v.name, startsAt: v.startsAt, venue: v.venue,
        levelMin: v.levelMin, levelMax: v.levelMax, teamCap: v.teamCap, capacity: v.capacity, format: v.format,
        matchFormat: v.matchFormat, approvalMode: v.approvalMode, prize: v.prize ?? null,
        coverUrl: cover, status: d.draft ? "draft" : "open", organizerId: org.player.id,
        playType: social ? "social" : "competition", rules, venueId: place.id, extraVenueIds: extra.map(v => v.id), shareMessage: shareMessage || null, ...extras,
      });
      await tx.insert(s.tournamentOrganizers).values({ tournamentId: id, playerId: org.player.id, role: "full" });
      await tx.insert(s.activityLog).values({
        tournamentId: id, actorType: "organizer", actorId: org.player.id, action: "tournament.created", payload: { slug: v.slug },
      });
    });
  } catch {
    // someone took the slug between the check and the insert
    return { ok: false, error: "slug", check: checkSlug(d.slug, await takenSlugs()) };
  }
  revalidatePath("/", "layout");
  redirect(`/org/t/${id}?created=1`);
}

async function ownTournament(tournamentId: string) {
  const org = await currentOrganizer();
  const rec = org ? await findById(tournamentId) : null;
  if (!org || !rec) return null;
  return rec.organizerId === org.player.id || (await isAdmin(await getDb(), org.player.id)) ? { org, rec } : null;
}

export async function decideAction(tournamentId: string, entryId: string, approve: boolean) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const, error: "forbidden" as const };
  const r = await writeTournament(tournamentId, { players: [own.org.player.id] }, st =>
    st.entries.get(entryId) ? decide(st, own.org.player.id, entryId, approve) : { ok: false as const, error: "not_found" as const });
  revalidatePath(`/org/t/${tournamentId}`);
  revalidatePath(`/t/${own.rec.slug}`);
  return r;
}

export async function addChannel(tournamentId: string, label: string) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const };
  const l = label.trim().slice(0, 40);
  if (!l) return { ok: false as const };
  const list = await channelsOf(tournamentId);
  const key = slugify(l) || `ch${list.length + 1}`;
  if (!list.some(c => c.key === key)) {
    const db = await getDb();
    await db.insert(s.shareChannels).values({ tournamentId, label: l, key }).onConflictDoNothing();
  }
  revalidatePath(`/org/t/${tournamentId}`);
  return { ok: true as const };
}

/** Organizer tools for the demo content. */
export async function removeExamplesAction(): Promise<{ ok: boolean }> {
  if (!(await currentOrganizer())) return { ok: false };
  const { removeExamples } = await import("@/lib/db/seed-demo");
  await removeExamples(await getDb());
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function loadExamplesAction(): Promise<{ ok: boolean }> {
  if (!(await currentOrganizer())) return { ok: false };
  const { insertExamples } = await import("@/lib/db/seed-demo");
  const ok = await insertExamples(await getDb());
  revalidatePath("/", "layout");
  return { ok };
}

/** Draft → open: players can see it and sign up. */
export async function publishAction(tournamentId: string) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const };
  const db = await getDb();
  await db.update(s.tournaments).set({ status: "open" }).where(and(eq(s.tournaments.id, tournamentId), eq(s.tournaments.status, "draft")));
  revalidatePath("/", "layout");
  return { ok: true as const };
}

async function freeSlug(base: string) {
  const taken = await takenSlugs();
  const root = base.slice(0, 28).replace(/-+$/, "");
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    if (checkSlug(slug, taken).ok) return slug;
  }
  return `${root.slice(0, 20)}-${shortCode().toLowerCase()}`;
}

/**
 * Copy an event. `category` set: a new category of the same event (same day, its own time, open
 * like the original). Otherwise a new draft one week later.
 */
export async function copyEventAction(tournamentId: string, category?: { name: string; time: string }) {
  const own = await ownTournament(tournamentId);
  if (!own) return { ok: false as const, error: "forbidden" as const };
  const db = await getDb();
  const [src] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
  if (!src) return { ok: false as const, error: "forbidden" as const };
  const label = category?.name.trim().slice(0, 30) ?? "";
  if (category && label.length < 2) return { ok: false as const, error: "category" as const };

  let startsAt = new Date(+src.startsAt + 7 * 86_400_000);
  if (category) {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" }).format(src.startsAt);
    const at = new Date(`${day}T${/^\d\d:\d\d$/.test(category.time) ? category.time : "19:00"}:00+04:00`);
    startsAt = Number.isNaN(+at) ? src.startsAt : at;
  }
  const shift = +startsAt - +src.startsAt;
  const id = crypto.randomUUID();
  const seriesId = category ? src.seriesId ?? src.id : null;
  const slug = await freeSlug(category ? `${src.slug}-${slugify(label) || "cat"}` : slugify(src.name, startsAt) || src.slug);
  const { id: _i, slug: _s, shortCode: _c, createdAt: _d, champion: _ch, ...rest } = src;
  await db.transaction(async tx => {
    if (category && !src.seriesId) await tx.update(s.tournaments).set({ seriesId }).where(eq(s.tournaments.id, src.id));
    await tx.insert(s.tournaments).values({
      ...rest, id, slug, shortCode: shortCode(), startsAt, offlineTeams: 0, example: false, featured: false,
      category: category ? label : src.category, seriesId,
      status: category ? (src.status === "draft" ? "draft" : "open") : "draft",
      endsAt: src.endsAt && !category ? new Date(+src.endsAt + shift) : category ? null : src.endsAt,
      applicationsCloseAt: src.applicationsCloseAt && !category ? new Date(+src.applicationsCloseAt + shift) : src.applicationsCloseAt,
    });
    await tx.insert(s.tournamentOrganizers).values({ tournamentId: id, playerId: src.organizerId ?? own.org.player.id, role: "full" });
    await tx.insert(s.activityLog).values({
      tournamentId: id, actorType: "organizer", actorId: own.org.player.id, action: category ? "tournament.category_added" : "tournament.copied",
      payload: { from: src.id },
    });
  });
  revalidatePath("/", "layout");
  redirect(category ? `/org/t/${id}` : `/org/t/${id}/edit`);
}

/** Save the organizer's WhatsApp message templates. Empty boxes go back to the built-in messages. */
export async function saveTemplatesAction(input: Record<string, string>): Promise<{ ok: true } | { ok: false; error: "forbidden" | "long" }> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "forbidden" };
  if (Object.values(input).some(v => typeof v === "string" && v.trim().length > TEMPLATE_MAX)) return { ok: false, error: "long" };
  const db = await getDb();
  await db.update(s.organizers).set({ messageTemplates: cleanTemplates(input) }).where(eq(s.organizers.playerId, org.player.id));
  revalidatePath("/", "layout");
  return { ok: true };
}
