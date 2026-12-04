import { cookies } from "next/headers";
import { cache } from "react";
import type { Player } from "@/lib/apply/store";
import { organizerOf, playerById } from "@/lib/db/repo";
import { SESSION_COOKIE, SESSION_TTL_MS, signSession, verifySession } from "./session";

export const VERIFIED_COOKIE = "mp_verified";
const VERIFIED_TTL_MS = 15 * 60_000;

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set (32+ chars)");
  return "dev-only-secret-change-me-0123456789";
}

const cookieOpts = (maxAgeMs: number) => ({
  httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: Math.floor(maxAgeMs / 1000),
});

/** Cached per request: the header, page and actions all ask. */
const sessionPlayerId = cache(async (): Promise<string | null> => {
  const tok = (await cookies()).get(SESSION_COOKIE)?.value;
  return (tok ? verifySession(tok, authSecret()) : null)?.playerId ?? null;
});

export const currentPlayer = cache(async (): Promise<Player | null> => {
  const id = await sessionPlayerId();
  return id ? playerById(id) : null;
});

/** Player and organizer rows are read side by side: one round trip to the database instead of two. */
export const currentOrganizer = cache(async () => {
  const id = await sessionPlayerId();
  if (!id) return null;
  const [me, org] = await Promise.all([currentPlayer(), organizerOf(id)]);
  return me && org ? { player: me, organizer: org } : null;
});

export async function startSession(playerId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession({ playerId }, authSecret()), cookieOpts(SESSION_TTL_MS));
  jar.delete(VERIFIED_COOKIE);
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** A phone that passed the code check but has no profile yet. Reuses the session signer with the phone as id. */
export async function markPhoneVerified(phone: string) {
  const tok = signSession({ playerId: `phone:${phone}` }, authSecret(), Date.now() - SESSION_TTL_MS + VERIFIED_TTL_MS);
  (await cookies()).set(VERIFIED_COOKIE, tok, cookieOpts(VERIFIED_TTL_MS));
}

export async function verifiedPhone(): Promise<string | null> {
  const tok = (await cookies()).get(VERIFIED_COOKIE)?.value;
  const s = tok ? verifySession(tok, authSecret()) : null;
  return s?.playerId.startsWith("phone:") ? s.playerId.slice(6) : null;
}
