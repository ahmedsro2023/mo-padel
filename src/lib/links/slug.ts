import { translitWord } from "./translit";
import { TZ } from "@/lib/region";

export const SLUG_MIN = 3;
export const SLUG_MAX = 32;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Words that collide with app routes or look official. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "new", "org", "me", "admin", "login", "logout", "api", "live", "t", "j", "app", "help", "about", "mopadel",
]);

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] as const;

/** Month of a date as Dubai sees it, so a 23:30 event never slips into the next month. */
function localMonth(d: Date): (typeof MONTHS)[number] {
  const m = Number(new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: TZ }).format(d));
  return MONTHS[m - 1]!;
}

export function cleanSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}

/** Readable slug from a tournament name: up to 3 distinctive words + the month. */
export function slugify(name: string, startsAt?: Date): string {
  const parts: string[] = [];
  for (const w of name.trim().split(/[\s\-—_،,.]+/).filter(Boolean)) {
    for (const p of cleanSlug(translitWord(w)).split("-").filter(Boolean)) {
      if (!parts.includes(p)) parts.push(p);
    }
  }
  const core = parts.slice(0, 3);
  if (core.length === 0) return "";
  if (startsAt) {
    const mon = localMonth(startsAt);
    if (!core.includes(mon)) core.push(mon);
  }
  return cleanSlug(core.join("-"));
}

export type SlugCheck =
  | { ok: true }
  | { ok: false; reason: "empty" | "too_short" | "too_long" | "invalid" | "reserved" | "taken"; suggestions: string[] };

export function checkSlug(slug: string, taken: ReadonlySet<string>): SlugCheck {
  const fail = (reason: Exclude<SlugCheck, { ok: true }>["reason"], suggestions: string[] = []) =>
    ({ ok: false, reason, suggestions }) as const;
  if (!slug) return fail("empty");
  if (slug.length < SLUG_MIN) return fail("too_short");
  if (slug.length > SLUG_MAX) return fail("too_long");
  if (!SLUG_RE.test(slug)) return fail("invalid");
  if (RESERVED_SLUGS.has(slug)) return fail("reserved", suggestSlugs(slug, taken));
  if (taken.has(slug)) return fail("taken", suggestSlugs(slug, taken));
  return { ok: true };
}

const isFree = (s: string, taken: ReadonlySet<string>) =>
  s.length >= SLUG_MIN && s.length <= SLUG_MAX && SLUG_RE.test(s) && !taken.has(s) && !RESERVED_SLUGS.has(s);

/** Up to 3 free alternatives: the next free number first, then word variants. */
export function suggestSlugs(slug: string, taken: ReadonlySet<string>): string[] {
  const base = cleanSlug(slug.replace(/-\d+$/, "")) || "padel";
  const out: string[] = [];
  const add = (s: string) => {
    const c = cleanSlug(s);
    if (isFree(c, taken) && !out.includes(c)) out.push(c);
  };
  for (let n = 2; n < 100 && out.length === 0; n++) add(`${base}-${n}`);
  const words = base.split("-");
  if (!words.includes("night")) add(`${base}-night`);
  if (words.length > 1) add(`${words.slice(1).join("-")}-cup`);
  add(`${base}-cup`);
  add(`${base}-open`);
  return out.slice(0, 3);
}
