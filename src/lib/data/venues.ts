import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import * as s from "@/lib/db/schema";

/** A saved place: offered again every time its organizer creates a tournament. */
export interface Venue { id: string; name: string; area: string; mapUrl: string | null; photoUrl: string | null }

export const photoUrl = (photoId: string | null) => (photoId ? `/api/venue-photo/${photoId}` : null);

const toVenue = (r: typeof s.venues.$inferSelect): Venue => ({
  id: r.id, name: r.name, area: r.area, mapUrl: r.mapUrl, photoUrl: photoUrl(r.photoId),
});

export async function listVenues(organizerId: string): Promise<Venue[]> {
  const db = await getDb();
  const rows = await db.select().from(s.venues).where(eq(s.venues.organizerId, organizerId)).orderBy(asc(s.venues.name));
  return rows.map(toVenue);
}

export async function venueById(id: string | null, organizerId?: string): Promise<Venue | null> {
  if (!id) return null;
  const db = await getDb();
  const [r] = await db.select().from(s.venues)
    .where(organizerId ? and(eq(s.venues.id, id), eq(s.venues.organizerId, organizerId)) : eq(s.venues.id, id));
  return r ? toVenue(r) : null;
}

/** Every saved place across organizers (one per name), for players picking where to play. */
export async function listAllVenues(): Promise<Venue[]> {
  const db = await getDb();
  const rows = await db.select().from(s.venues).orderBy(asc(s.venues.name));
  const seen = new Set<string>();
  return rows.map(toVenue).filter(v => { const k = v.name.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Several places, in the order asked (missing or someone else's are skipped). */
export async function venuesByIds(ids: string[], organizerId?: string): Promise<Venue[]> {
  const want = [...new Set(ids.filter(Boolean))];
  if (!want.length) return [];
  const db = await getDb();
  const rows = await db.select().from(s.venues)
    .where(organizerId ? and(inArray(s.venues.id, want), eq(s.venues.organizerId, organizerId)) : inArray(s.venues.id, want));
  const by = new Map(rows.map(r => [r.id, toVenue(r)]));
  return want.map(id => by.get(id)).filter((v): v is Venue => !!v);
}

export async function venuePhoto(id: string) {
  const db = await getDb();
  const [r] = await db.select({ mime: s.venuePhotos.mime, data: s.venuePhotos.data }).from(s.venuePhotos).where(eq(s.venuePhotos.id, id));
  return r ?? null;
}

export async function playerPhoto(id: string) {
  const db = await getDb();
  const [r] = await db.select({ mime: s.playerPhotos.mime, data: s.playerPhotos.data }).from(s.playerPhotos).where(eq(s.playerPhotos.id, id));
  return r ?? null;
}
