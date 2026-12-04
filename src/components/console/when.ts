import { fmtDay, fmtTime } from "@/components/format";
import { fill, type Dict } from "@/i18n";
import { TZ } from "@/lib/region";

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** "Happening now", "Today · starts in 2h 10m", "Tomorrow at 7:00 pm", or the date and time. */
export function whenText(t: Dict, at: Date, now: Date, live: boolean) {
  if (live) return t.dash.liveNow;
  const mins = Math.round((at.getTime() - now.getTime()) / 60_000);
  if (dayKey(at) === dayKey(now)) {
    const h = Math.floor(mins / 60), m = mins % 60;
    return fill(t.dash.todayIn, { time: h ? fill(t.dash.hm, { h, m }) : fill(t.dash.m, { m }) });
  }
  if (dayKey(at) === dayKey(new Date(now.getTime() + 86_400_000))) return fill(t.dash.tomorrowAt, { time: fmtTime(at, t.locale) });
  return `${fmtDay(at, t.locale)} · ${fmtTime(at, t.locale)}`;
}

