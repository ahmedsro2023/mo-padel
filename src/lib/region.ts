/**
 * Where the app runs: Dubai, UAE. Change it here only.
 * Times are shown and entered in Dubai time; phones are UAE mobiles.
 */
export const TZ = "Asia/Dubai";
/** Dubai has no daylight saving, so the offset is fixed. */
export const UTC_OFFSET = "+04:00";
export const AR_LOCALE = "ar-AE-u-nu-latn";
export const EN_LOCALE = "en-GB";
export const COUNTRY_CODE = "+971";
export const PHONE_FLAG = "🇦🇪";
export const PHONE_PLACEHOLDER = "05x xxx xxxx";
export const CURRENCY = "AED";

/** UAE mobiles in national form: 050, 052, 054, 055, 056, 058 + 7 digits. */
export const MOBILE_RE = /^05[024568]\d{7}$/;

/** +971501234567 → 050 123 4567 for display. */
export function displayPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  if (!e164.startsWith(COUNTRY_CODE)) return e164;
  const n = "0" + e164.slice(COUNTRY_CODE.length);
  return n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n;
}

export const intlLocale = (locale: string) => (locale === "ar" ? AR_LOCALE : EN_LOCALE);
