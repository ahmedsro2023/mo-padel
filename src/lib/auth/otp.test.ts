import { describe, expect, it } from "vitest";
import { OTP, checkOtp, issueOtp } from "./otp";

const PHONE = "+201001234567";
const T0 = 1_800_000_000_000;

describe("issueOtp", () => {
  it("issues a 4-digit code and stores only its hash", () => {
    const r = issueOtp(PHONE, T0, undefined, () => 0.98765);
    if (!r.ok) throw new Error("expected ok");
    expect(r.code).toBe("9876");
    expect(JSON.stringify(r.record)).not.toContain(r.code);
    expect(r.record.expiresAt).toBe(T0 + OTP.ttlMs);
  });

  it("blocks a resend inside the cooldown", () => {
    const first = issueOtp(PHONE, T0);
    if (!first.ok) throw new Error();
    const again = issueOtp(PHONE, T0 + 5_000, first.record);
    expect(again).toMatchObject({ ok: false, error: "cooldown" });
    if (again.ok) throw new Error();
    expect(again.retryInMs).toBe(OTP.resendMs - 5_000);
  });

  it("allows a resend after the cooldown and resets attempts", () => {
    const first = issueOtp(PHONE, T0);
    if (!first.ok) throw new Error();
    const again = issueOtp(PHONE, T0 + OTP.resendMs, { ...first.record, attempts: 3 });
    expect(again.ok && again.record.attempts).toBe(0);
  });
});

describe("checkOtp", () => {
  const issued = issueOtp(PHONE, T0, undefined, () => 0.5);
  if (!issued.ok) throw new Error();
  const { record, code } = issued;

  it("accepts the right code", () => {
    expect(checkOtp(record, PHONE, code, T0 + 1000)).toEqual({ ok: true });
  });
  it("rejects a wrong code and counts the attempt", () => {
    const r = checkOtp(record, PHONE, code === "0000" ? "1111" : "0000", T0 + 1000);
    expect(r).toMatchObject({ ok: false, error: "wrong", attemptsLeft: OTP.maxAttempts - 1 });
  });
  it("locks after too many attempts even with the right code", () => {
    expect(checkOtp({ ...record, attempts: OTP.maxAttempts }, PHONE, code, T0 + 1000)).toMatchObject({ ok: false, error: "locked" });
  });
  it("rejects an expired code", () => {
    expect(checkOtp(record, PHONE, code, T0 + OTP.ttlMs + 1)).toMatchObject({ ok: false, error: "expired" });
  });
  it("rejects when no code was sent", () => {
    expect(checkOtp(undefined, PHONE, code, T0)).toMatchObject({ ok: false, error: "missing" });
  });
  it("does not accept another phone's code", () => {
    expect(checkOtp(record, "+201112223334", code, T0 + 1000)).toMatchObject({ ok: false, error: "wrong" });
  });
});
