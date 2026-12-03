import { createHash, timingSafeEqual } from "node:crypto";

export const OTP = {
  length: 4,
  ttlMs: 5 * 60_000,
  resendMs: 30_000,
  maxAttempts: 5,
} as const;

export interface OtpRecord {
  phone: string;
  codeHash: string;
  sentAt: number;
  expiresAt: number;
  attempts: number;
}

const hash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}`).digest("hex");

export type IssueResult =
  | { ok: true; code: string; record: OtpRecord }
  | { ok: false; error: "cooldown"; retryInMs: number };

export function issueOtp(phone: string, now: number, prev?: OtpRecord, random: () => number = Math.random): IssueResult {
  if (prev && now - prev.sentAt < OTP.resendMs) {
    return { ok: false, error: "cooldown", retryInMs: OTP.resendMs - (now - prev.sentAt) };
  }
  const code = String(Math.floor(random() * 10 ** OTP.length)).padStart(OTP.length, "0");
  return { ok: true, code, record: { phone, codeHash: hash(phone, code), sentAt: now, expiresAt: now + OTP.ttlMs, attempts: 0 } };
}

export type CheckResult =
  | { ok: true }
  | { ok: false; error: "missing" | "expired" | "locked" }
  | { ok: false; error: "wrong"; attemptsLeft: number };

/** Callers must persist `attempts + 1` on a wrong code. */
export function checkOtp(record: OtpRecord | undefined, phone: string, code: string, now: number): CheckResult {
  if (!record) return { ok: false, error: "missing" };
  if (record.attempts >= OTP.maxAttempts) return { ok: false, error: "locked" };
  if (now > record.expiresAt) return { ok: false, error: "expired" };
  const a = Buffer.from(hash(phone, code));
  const b = Buffer.from(record.codeHash);
  if (record.phone === phone && a.length === b.length && timingSafeEqual(a, b)) return { ok: true };
  return { ok: false, error: "wrong", attemptsLeft: OTP.maxAttempts - record.attempts - 1 };
}
