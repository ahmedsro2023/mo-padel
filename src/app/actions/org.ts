"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decide } from "@/lib/apply/service";
import { currentOrganizer, startSession } from "@/lib/auth/current";
import { hashPassword, MIN_PASSWORD, verifyPassword } from "@/lib/auth/password";
import { COVER_CHOICES } from "@/lib/data/photos";
import { channelsOf, findById, takenSlugs } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { eq, sql } from "drizzle-orm";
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
  const id = crypto.randomUUID();
  const db = await getDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(s.tournaments).values({
        id, slug: v.slug, shortCode: shortCode(), name: v.name, startsAt: v.startsAt, venue: v.venue,
        levelMin: v.levelMin, levelMax: v.levelMax, teamCap: v.teamCap, capacity: v.capacity, format: v.format,
        matchFormat: v.matchFormat, approvalMode: v.approvalMode, prize: v.prize ?? null,
        coverUrl: COVER_CHOICES[d.coverIndex] ?? COVER_CHOICES[0]!, status: "open", organizerId: org.player.id,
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
