import { intlLocale, TZ } from "@/lib/region";

export const dayOfMonth = (d: Date) => new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: TZ }).format(d);
export const shortMonth = (d: Date, locale = "en") => new Intl.DateTimeFormat(intlLocale(locale), { month: "short", timeZone: TZ }).format(d);
export { fmtDay, fmtTime, r1 } from "@/lib/links/share";

/** "2026-12-10" and "19:00" in Dubai time, for date and time inputs. */
export function dubaiDateTime(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
