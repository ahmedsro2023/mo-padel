"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decide } from "@/lib/apply/service";
import { currentOrganizer, startSession } from "@/lib/auth/current";
import { hashPassword, MIN_PASSWORD, verifyPassword } from "@/lib/auth/password";
import { COVER_CHOICES } from "@/lib/data/photos";
import { channelsOf, findById, takenSlugs } from "@/lib/data/tournaments";
import { venueById, type Venue } from "@/lib/data/venues";
import { RULES_MAX } from "@/content/padel-rules";
import { getDb } from "@/lib/db/client";
import { and, eq, sql } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { writeTournament } from "@/lib/db/uow";
import { checkSlug, slugify, type SlugCheck } from "@/lib/links/slug";
import { shortCode } from "@/lib/links/short-code";
import { createTournamentSchema, suggestFormat } from "@/lib/validation";

/**
 * Organizers log in with email + password. Accounts are created by the admin, not by sign-up.
 * A failed attempt waits a moment so passwords can't be tried quickly.
 */
export async function orgLogin(email: string, password: string): Promise<{ ok: true } | { ok: false; error: "wrong" }> {
  const e = email.trim().toLowerCase();
  const db = await getDb();
  const [row] = e ? await db.select().from(s.organizers).where(sql`lower(${s.organizers.email}) = ${e}`) : [];
  const ok = !!row && (await verifyPassword(password, row.passwordHash));
  if (!ok) {
    await new Promise(r => setTimeout(r, 800));
    return { ok: false, error: "wrong" };
  }
  await startSession(row!.playerId);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePassword(current: string, next: string): Promise<{ ok: true } | { ok: false; error: "login" | "wrong" | "short" | "same" }> {
  const org = await currentOrganizer();
  if (!org) return { ok: false, error: "login" };
  if (next.length < MIN_PASSWORD) return { ok: false, error: "short" };
  if (next === current) return { ok: false, error: "same" };
  const db = await getDb();
  const [row] = await db.select().from(s.organizers).where(eq(s.organizers.playerId, org.player.id));
  if (!row || !(await verifyPassword(current, row.passwordHash))) {
    await new Promise(r => setTimeout(r, 800));
    return { ok: false, error: "wrong" };
  }
  await db.update(s.organizers).set({ passwordHash: await hashPassword(next) }).where(eq(s.organizers.playerId, org.player.id));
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
  name: string; slug: string; startsAt: string; venueId: string; levelMin: number; levelMax: number;
  teamCap: number | null; capacity: number; matchFormat: "oneSet" | "bo3"; approvalMode: "auto" | "manual";
  playType: "social" | "competition"; rules: string;
  /** -1 = the place's court photo */
  prize?: string; coverIndex: number;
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
  const parsed = createTournamentSchema.safeParse({
    ...d, venue: place.name, startsAt: new Date(d.startsAt), format: suggestFormat(d.capacity), prize: d.prize || undefined,
    // social: no levels, no approvals, no rules
    ...(social ? { levelMin: 0, levelMax: 7, teamCap: null, approvalMode: "auto" } : {}),
  });
  if (!parsed.success) return { ok: false, error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const v = parsed.data;
  const rules = social ? null : d.rules.trim().slice(0, RULES_MAX) || null;
  const cover = d.coverIndex === -1 && place.photoUrl ? place.photoUrl : COVER_CHOICES[d.coverIndex] ?? COVER_CHOICES[0]!;
  const id = crypto.randomUUID();
  const db = await getDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(s.tournaments).values({
        id, slug: v.slug, shortCode: shortCode(), name: v.name, startsAt: v.startsAt, venue: v.venue,
        levelMin: v.levelMin, levelMax: v.levelMax, teamCap: v.teamCap, capacity: v.capacity, format: v.format,
        matchFormat: v.matchFormat, approvalMode: v.approvalMode, prize: v.prize ?? null,
        coverUrl: cover, status: "open", organizerId: org.player.id,
        playType: social ? "social" : "competition", rules, venueId: place.id,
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
  return org && rec && rec.organizerId === org.player.id ? { org, rec } : null;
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
