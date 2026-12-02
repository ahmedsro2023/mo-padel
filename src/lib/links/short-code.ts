/** No 0/o, 1/l/i: codes get read aloud and printed on posters. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const SHORT_CODE_LEN = 5;

export function shortCode(random: () => number = Math.random): string {
  let s = "";
  for (let i = 0; i < SHORT_CODE_LEN; i++) s += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return s;
}

export function isShortCode(s: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${SHORT_CODE_LEN}}$`).test(s);
}
