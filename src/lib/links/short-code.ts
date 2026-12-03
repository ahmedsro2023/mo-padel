/** No 0/o, 1/l/i: codes get read aloud and printed on posters. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const SHORT_CODE_LEN = 5;

/** 5-letter page names at the site root that a short code must never shadow. */
export const RESERVED_CODES: ReadonlySet<string> = new Set(["terms"]);

export function shortCode(random: () => number = Math.random): string {
  for (;;) {
    let s = "";
    for (let i = 0; i < SHORT_CODE_LEN; i++) s += ALPHABET[Math.floor(random() * ALPHABET.length)];
    if (!RESERVED_CODES.has(s)) return s;
  }
}

export function isShortCode(s: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${SHORT_CODE_LEN}}$`).test(s);
}
