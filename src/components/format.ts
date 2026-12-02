const LOCALE = "ar-EG-u-nu-latn";
const TZ = "Africa/Cairo";

export const dayOfMonth = (d: Date) => new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: TZ }).format(d);
export const shortMonth = (d: Date) => new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: TZ }).format(d);
export { fmtDay, fmtTime, r1 } from "@/lib/links/share";
