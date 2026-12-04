import { describe, expect, it } from "vitest";
import { isShortCode, shortCode } from "./short-code";
import { channelUrl, inviteUrl, shareText, tournamentUrl } from "./share";

describe("shortCode", () => {
  it("makes 5 unambiguous lowercase characters", () => {
    for (let i = 0; i < 50; i++) {
      const c = shortCode();
      expect(isShortCode(c)).toBe(true);
      expect(c).not.toMatch(/[01ilo]/);
    }
  });

  it("never returns a reserved page name", () => {
    const seq = [..."terms"].map(ch => "abcdefghjkmnpqrstuvwxyz23456789".indexOf(ch) / 31 + 0.001);
    let i = 0;
    const rnd = () => (i < seq.length ? seq[i++]! : 0);
    expect(shortCode(rnd)).toBe("aaaaa");
  });

  it("is deterministic with an injected random source", () => {
    expect(shortCode(() => 0)).toBe("aaaaa");
  });
});

describe("urls", () => {
  it("builds tournament, channel and invite urls", () => {
    expect(tournamentUrl("zayed-cup")).toBe("https://mopadel.app/t/zayed-cup");
    expect(channelUrl("zayed-cup", "club group")).toBe("https://mopadel.app/t/zayed-cup?via=club-group");
    expect(inviteUrl("zayed-cup", "ab12")).toBe("https://mopadel.app/t/zayed-cup/j/ab12");
  });
});

describe("shareText", () => {
  it("writes the WhatsApp announcement with Latin digits and the link last", () => {
    const text = shareText({
      name: "كأس الشيخ زايد",
      startsAt: new Date("2026-12-10T19:00:00+02:00"),
      venue: "نادي الشيخ زايد",
      levelMin: 3,
      levelMax: 3.9,
      capacity: 16,
      confirmedTeams: 11,
      slug: "sheikh-zayed-dec",
    });
    expect(text).toContain("كأس الشيخ زايد");
    expect(text).toContain("3.0–3.9");
    expect(text).toContain("فاضل 5 أماكن");
    expect(text).toMatch(/10/);
    expect(text).not.toMatch(/[٠-٩]/);
    expect(text.trim().split("\n").at(-1)).toBe("https://mopadel.app/t/sheikh-zayed-dec");
  });

  it("says the tournament is full when no places are left", () => {
    const text = shareText({
      name: "X",
      startsAt: new Date("2026-12-10T19:00:00+02:00"),
      venue: "Y",
      levelMin: 2,
      levelMax: 2.9,
      capacity: 8,
      confirmedTeams: 8,
      slug: "x-dec",
    });
    expect(text).toContain("الأماكن كملت");
  });

  const base = {
    name: "Cup", startsAt: new Date("2026-12-10T19:00:00+02:00"), venue: "Club", levelMin: 3, levelMax: 3.9,
    capacity: 16, confirmedTeams: 11, slug: "cup-dec",
  };
  it("renders a custom message with placeholders", () => {
    const text = shareText({ ...base, shareMessage: "Join {name} at {venue}, level {level}, {places}\n{link}" }, "en");
    expect(text).toBe("Join Cup at Club, level 3.0–3.9, 5 places left\nhttps://mopadel.app/t/cup-dec");
  });
  it("appends the link when the custom message has none", () => {
    const text = shareText({ ...base, shareMessage: "Come play {unknown}" }, "en");
    expect(text).toBe("Come play {unknown}\nhttps://mopadel.app/t/cup-dec");
  });
  it("falls back to the default when the custom message is blank", () => {
    expect(shareText({ ...base, shareMessage: "  " }, "en")).toContain("Sign up here");
  });
});
