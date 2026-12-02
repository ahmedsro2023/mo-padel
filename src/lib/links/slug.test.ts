import { describe, expect, it } from "vitest";
import { checkSlug, cleanSlug, slugify, suggestSlugs } from "./slug";

const DEC = new Date("2026-12-10T19:00:00+02:00");

describe("slugify", () => {
  it("translates known Arabic words and appends the month", () => {
    expect(slugify("كأس الشيخ زايد", DEC)).toBe("cup-sheikh-zayed-dec");
  });

  it("drops filler words like بطولة", () => {
    expect(slugify("بطولة مدينتي ماسترز", DEC)).toBe("madinaty-masters-dec");
  });

  it("transliterates unknown Arabic words and strips the article", () => {
    expect(slugify("نادي الصيد", DEC)).toBe("club-syd-dec");
  });

  it("keeps Latin names", () => {
    expect(slugify("Zamalek Open", DEC)).toBe("zamalek-open-dec");
  });

  it("keeps at most three words before the month", () => {
    expect(slugify("دوري الشتاء أكتوبر الكبرى", DEC)).toBe("league-winter-october-dec");
  });

  it("does not repeat the month if the name already has it", () => {
    expect(slugify("Dec Night", DEC)).toBe("dec-night");
  });

  it("returns an empty string for an empty name", () => {
    expect(slugify("   ", DEC)).toBe("");
  });

  it("never exceeds 32 characters or ends with a dash", () => {
    const s = slugify("Supercalifragilistic Expialidocious Tournament", DEC);
    expect(s.length).toBeLessThanOrEqual(32);
    expect(s.endsWith("-")).toBe(false);
  });

  it("ignores Arabic diacritics", () => {
    expect(slugify("كَأْس زايد", DEC)).toBe("cup-zayed-dec");
  });
});

describe("cleanSlug", () => {
  it("lowercases and collapses invalid characters into single dashes", () => {
    expect(cleanSlug("  Zayed__Cup!!2026 ")).toBe("zayed-cup-2026");
  });
});

describe("checkSlug", () => {
  const taken = new Set(["sheikh-zayed-dec"]);

  it("accepts a free slug", () => {
    expect(checkSlug("zayed-night", taken)).toEqual({ ok: true });
  });

  it("rejects short slugs", () => {
    expect(checkSlug("ab", taken)).toMatchObject({ ok: false, reason: "too_short" });
  });

  it("rejects reserved words", () => {
    expect(checkSlug("admin", taken)).toMatchObject({ ok: false, reason: "reserved" });
  });

  it("rejects invalid characters", () => {
    expect(checkSlug("Zayed Cup", taken)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("rejects taken slugs and offers free suggestions", () => {
    const r = checkSlug("sheikh-zayed-dec", taken);
    expect(r).toMatchObject({ ok: false, reason: "taken" });
    if (r.ok) throw new Error("expected failure");
    expect(r.suggestions.length).toBeGreaterThan(0);
    for (const s of r.suggestions) expect(taken.has(s)).toBe(false);
  });
});

describe("suggestSlugs", () => {
  it("returns up to three unique, free, valid slugs", () => {
    const taken = new Set(["zayed-cup", "zayed-cup-2"]);
    const out = suggestSlugs("zayed-cup", taken);
    expect(out.length).toBeLessThanOrEqual(3);
    expect(new Set(out).size).toBe(out.length);
    for (const s of out) {
      expect(taken.has(s)).toBe(false);
      expect(checkSlug(s, taken).ok).toBe(true);
    }
    expect(out).toContain("zayed-cup-3");
  });
});
