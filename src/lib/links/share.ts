import { cleanSlug } from "./slug";

export const SITE = "https://mopadel.app";

export const tournamentUrl = (slug: string) => `${SITE}/t/${slug}`;
export const shortUrl = (code: string) => `${SITE}/${code}`;
export const liveUrl = (slug: string) => `${SITE}/t/${slug}/live`;
export const inviteUrl = (slug: string, code: string) => `${SITE}/t/${slug}/j/${code}`;
export const channelUrl = (slug: string, channel: string) =>
  `${tournamentUrl(slug)}?via=${encodeURIComponent(cleanSlug(channel))}`;
export const whatsappShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

const LOCALE = "ar-EG-u-nu-latn";
const TZ = "Africa/Cairo";
export const fmtDay = (d: Date) =>
  new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(d);
export const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(d);
export const r1 = (n: number) => n.toFixed(1);

export interface ShareInput {
  name: string;
  startsAt: Date;
  venue: string;
  levelMin: number;
  levelMax: number;
  capacity: number;
  confirmedTeams: number;
  slug: string;
  channel?: string;
}

/** The WhatsApp announcement. The link goes last so WhatsApp builds the preview from it. */
export function shareText(t: ShareInput): string {
  const left = Math.max(0, t.capacity - t.confirmedTeams);
  const places = left === 0 ? "الأماكن كملت، سجّل في قايمة الانتظار" : `فاضل ${left} أماكن`;
  const url = t.channel ? channelUrl(t.slug, t.channel) : tournamentUrl(t.slug);
  return [
    `🎾 ${t.name}`,
    `🗓️ ${fmtDay(t.startsAt)} الساعة ${fmtTime(t.startsAt)}`,
    `📍 ${t.venue}`,
    `مستوى ${r1(t.levelMin)}–${r1(t.levelMax)} · ${t.capacity} فريق · ${places}`,
    "سجّل من هنا 👇",
    url,
  ].join("\n");
}
