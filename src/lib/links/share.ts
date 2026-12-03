import { cleanSlug } from "./slug";
import { intlLocale, TZ } from "@/lib/region";

export const SITE = "https://mopadel.app";

export const tournamentUrl = (slug: string) => `${SITE}/t/${slug}`;
export const shortUrl = (code: string) => `${SITE}/${code}`;
export const liveUrl = (slug: string) => `${SITE}/t/${slug}/live`;
export const inviteUrl = (slug: string, code: string) => `${SITE}/t/${slug}/j/${code}`;
export const channelUrl = (slug: string, channel: string) =>
  `${tournamentUrl(slug)}?via=${encodeURIComponent(cleanSlug(channel))}`;
export const whatsappShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Arabic keeps Latin digits (CLAUDE.md §13). Times are always Dubai time. */
export { intlLocale };
export const fmtDay = (d: Date, locale = "ar") =>
  new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(d);
export const fmtTime = (d: Date, locale = "ar") =>
  new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(d);
export const r1 = (n: number) => n.toFixed(1);

export interface ShareInput {
  name: string;
  startsAt: Date;
  venue: string;
  levelMin: number;
  levelMax: number;
  capacity: number;
  confirmedTeams: number;
  playType?: "social" | "competition";
  confirmedPlayers?: number;
  slug: string;
  channel?: string;
}

/** The WhatsApp announcement, in the organizer's language. The link goes last so WhatsApp builds the preview from it. */
export function shareText(t: ShareInput, locale = "ar"): string {
  const social = t.playType === "social";
  const left = social ? Math.max(0, t.capacity * 2 - (t.confirmedPlayers ?? 0)) : Math.max(0, t.capacity - t.confirmedTeams);
  const url = t.channel ? channelUrl(t.slug, t.channel) : tournamentUrl(t.slug);
  const range = `${r1(t.levelMin)}–${r1(t.levelMax)}`;
  if (locale === "en") {
    const places = left === 0 ? "Full, join the waitlist" : `${left} places left`;
    return [
      `🎾 ${t.name}`,
      `🗓️ ${fmtDay(t.startsAt, "en")} at ${fmtTime(t.startsAt, "en")}`,
      `📍 ${t.venue}`,
      social ? `Social play · any level · come alone · ${places}` : `Level ${range} · ${t.capacity} teams · ${places}`,
      "Sign up here 👇",
      url,
    ].join("\n");
  }
  const places = left === 0 ? "الأماكن كملت، سجّل في قايمة الانتظار" : `فاضل ${left} أماكن`;
  return [
    `🎾 ${t.name}`,
    `🗓️ ${fmtDay(t.startsAt)} الساعة ${fmtTime(t.startsAt)}`,
    `📍 ${t.venue}`,
    social ? `لعب اجتماعي · أي مستوى · تعالى لوحدك · ${places}` : `مستوى ${range} · ${t.capacity} فريق · ${places}`,
    "سجّل من هنا 👇",
    url,
  ].join("\n");
}
