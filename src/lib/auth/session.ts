import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "mp_session";
/** 180 days: returning players should never see the login again on the same phone. */
export const SESSION_TTL_MS = 180 * 24 * 60 * 60_000;

export interface Session {
  playerId: string;
  exp: number;
}

const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function signSession(p: { playerId: string }, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ playerId: p.playerId, exp: now + SESSION_TTL_MS })).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifySession(token: string, secret: string, now = Date.now()): Session | null {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [body, sig] = parts as [string, string];
  const expect = Buffer.from(sign(body, secret));
  const got = Buffer.from(sig);
  if (expect.length !== got.length || !timingSafeEqual(expect, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    if (typeof s.playerId !== "string" || typeof s.exp !== "number" || s.exp < now) return null;
    return { playerId: s.playerId, exp: s.exp };
  } catch {
    return null;
  }
}
