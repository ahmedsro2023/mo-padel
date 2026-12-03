import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const scrypt = (pw: string, salt: Buffer, len: number, opts: ScryptOptions) =>
  new Promise<Buffer>((res, rej) => scryptCb(pw, salt, len, opts, (e, k) => (e ? rej(e) : res(k))));

const N = 16384, R = 8, P = 1, LEN = 64;

/**
 * scrypt:N:r:p:salt:hash (base64url). The password itself is never stored.
 * ":" and not "$": .env loaders treat "$NAME" as a variable and would corrupt the hash.
 */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, LEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join(":");
}

export async function verifyPassword(pw: string, stored: string | null | undefined): Promise<boolean> {
  const parts = (stored ?? "").split(/[:$]/);
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, salt, hash] = parts as [string, string, string, string, string, string];
  try {
    const want = Buffer.from(hash, "base64url");
    const got = await scrypt(pw, Buffer.from(salt, "base64url"), want.length, { N: +n, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
    return got.length === want.length && timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

export const MIN_PASSWORD = 8;
