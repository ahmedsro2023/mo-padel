import { cleanSlug } from "./slug";
import { fillTemplate, TEMPLATE_MAX, TEMPLATE_PLACEHOLDERS, templateOf } from "./templates";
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
  /** the organizer's own template; see SHARE_PLACEHOLDERS */
  shareMessage?: string | null;
  /** the organizer's templates; their announcement is used when the event has no message of its own */
  organizerTemplates?: Record<string, string> | null;
  /** saved places with map links (main first) */
  places?: { name: string; map: string | null }[];
}

/** One line per place: name, then its map link when there is one. */
const placeLines = (t: { venue: string; places?: { name: string; map: string | null }[] }) =>
  t.places?.length ? t.places.flatMap(p => [`📍 ${p.name}`, ...(p.map ? [p.map] : [])]) : [`📍 ${t.venue}`];
const mapLinks = (t: { places?: { name: string; map: string | null }[] }) =>
  (t.places ?? []).filter(p => p.map).map(p => (t.places!.length > 1 ? `${p.name}: ${p.map}` : p.map!)).join("\n");

export const SHARE_PLACEHOLDERS = TEMPLATE_PLACEHOLDERS.announce;
export const SHARE_MESSAGE_MAX = TEMPLATE_MAX;

/** Fill a message template; the link is always there (appended when the template has no {link}). */
export const renderShareMessage = fillTemplate;

/** `wa.me` link that opens a chat with this number (E.164, with or without +). */
export const whatsappToUrl = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

/** The WhatsApp announcement, in the organizer's language. The link goes last so WhatsApp builds the preview from it. */
export function shareText(t: ShareInput, locale = "ar"): string {
  const social = t.playType === "social";
  const left = social ? Math.max(0, t.capacity * 2 - (t.confirmedPlayers ?? 0)) : Math.max(0, t.capacity - t.confirmedTeams);
  const url = t.channel ? channelUrl(t.slug, t.channel) : tournamentUrl(t.slug);
  const range = `${r1(t.levelMin)}–${r1(t.levelMax)}`;
  const custom = t.shareMessage?.trim() || templateOf(t.organizerTemplates, "announce");
  if (custom) {
    const en = locale === "en";
    const places = left === 0 ? (en ? "Full, join the waitlist" : "الأماكن كملت، سجّل في قايمة الانتظار") : en ? `${left} places left` : `فاضل ${left} أماكن`;
    return renderShareMessage(custom, {
      name: t.name, date: fmtDay(t.startsAt, locale), time: fmtTime(t.startsAt, locale), venue: t.venue, map: mapLinks(t),
      level: social ? (en ? "any level" : "أي مستوى") : range, places, link: url,
    });
  }
  if (locale === "en") {
    const places = left === 0 ? "Full, join the waitlist" : `${left} places left`;
    return [
      `🎾 ${t.name}`,
      `🗓️ ${fmtDay(t.startsAt, "en")} at ${fmtTime(t.startsAt, "en")}`,
      ...placeLines(t),
      social ? `Social play · any level · come alone · ${places}` : `Level ${range} · ${t.capacity} teams · ${places}`,
      "Sign up here 👇",
      url,
    ].join("\n");
  }
  const places = left === 0 ? "الأماكن كملت، سجّل في قايمة الانتظار" : `فاضل ${left} أماكن`;
  return [
    `🎾 ${t.name}`,
    `🗓️ ${fmtDay(t.startsAt)} الساعة ${fmtTime(t.startsAt)}`,
    ...placeLines(t),
    social ? `لعب اجتماعي · أي مستوى · تعالى لوحدك · ${places}` : `مستوى ${range} · ${t.capacity} فريق · ${places}`,
    "سجّل من هنا 👇",
    url,
  ].join("\n");
}

/** The "you're confirmed / reminder" message for one player, from the organizer's template or the default. */
export function playerMessage(
  x: { name: string; startsAt: Date; venue: string; slug: string; organizerTemplates?: Record<string, string> | null; places?: { name: string; map: string | null }[] },
  player: string, locale: string, fallback: string,
): string {
  return fillTemplate(templateOf(x.organizerTemplates, "approved") ?? fallback, {
    player, event: x.name, date: fmtDay(x.startsAt, locale), time: fmtTime(x.startsAt, locale), venue: x.venue, map: mapLinks(x), link: tournamentUrl(x.slug),
  });
}
