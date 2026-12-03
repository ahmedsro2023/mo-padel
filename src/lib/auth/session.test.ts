import { describe, expect, it } from "vitest";
import { SESSION_TTL_MS, signSession, verifySession } from "./session";

const SECRET = "test-secret-that-is-long-enough-123";
const NOW = 1_800_000_000_000;

describe("session tokens", () => {
  it("round-trips a player id", () => {
    const tok = signSession({ playerId: "p1" }, SECRET, NOW);
    expect(verifySession(tok, SECRET, NOW + 1000)).toEqual({ playerId: "p1", exp: NOW + SESSION_TTL_MS });
  });

  it("rejects a tampered payload", () => {
    const tok = signSession({ playerId: "p1" }, SECRET, NOW);
    const [, sig] = tok.split(".");
    const forged = Buffer.from(JSON.stringify({ playerId: "p2", exp: NOW + SESSION_TTL_MS })).toString("base64url");
    expect(verifySession(`${forged}.${sig}`, SECRET, NOW)).toBeNull();
  });

  it("rejects another secret", () => {
    expect(verifySession(signSession({ playerId: "p1" }, SECRET, NOW), "other-secret-other-secret-123", NOW)).toBeNull();
  });

  it("rejects an expired token", () => {
    const tok = signSession({ playerId: "p1" }, SECRET, NOW);
    expect(verifySession(tok, SECRET, NOW + SESSION_TTL_MS + 1)).toBeNull();
  });

  it("rejects garbage", () => {
    for (const g of ["", "abc", "a.b.c", ".", "x."]) expect(verifySession(g, SECRET, NOW)).toBeNull();
  });
});
