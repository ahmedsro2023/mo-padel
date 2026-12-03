import { PHOTOS } from "./photos";
import type { TournamentRow } from "./types";

/**
 * Demo data loaded into an empty database (always for the local PGlite database,
 * on Supabase only when SEED_DEMO=1).
 * Demo organizer: log in at /org/login with 01000000000 (the dev code shows on screen).
 */
type Side = "right" | "left" | "both";
export type SeedPlayer = [phone: string, name: string, rating: number, side: Side];

export const DEMO_ORGANIZER = { id: "00000000-0000-4000-8000-000000000001", phone: "+201000000000", name: "ياسر حمدي", club: "نادي الشيخ زايد" };
export const SEED_ORGANIZERS = [
  DEMO_ORGANIZER,
  { id: "00000000-0000-4000-8000-000000000002", phone: "+201000000002", name: "سارة عادل", club: "المعادي بادل كلوب" },
  { id: "00000000-0000-4000-8000-000000000003", phone: "+201000000003", name: "كريم فؤاد", club: "الرحاب سبورتس" },
  { id: "00000000-0000-4000-8000-000000000004", phone: "+201000000004", name: "منى السيد", club: "كلوب هاوس مدينتي" },
];

const base = {
  teamCap: null, matchFormat: "oneSet", approvalMode: "auto", applicationsCloseAt: null,
  featured: false, prize: null, champion: null, offlineTeams: 0, createdAt: new Date("2026-11-20T10:00:00Z"),
} as const;

export const SEED_TOURNAMENTS: TournamentRow[] = [
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", slug: "cup-sheikh-zayed-dec", shortCode: "k7q2m",
    name: "كأس الشيخ زايد", startsAt: new Date("2026-12-10T19:00:00+02:00"), venue: "نادي الشيخ زايد",
    levelMin: 3.0, levelMax: 3.9, teamCap: 7.3, capacity: 16, format: "groups_knockout", status: "open",
    approvalMode: "manual", featured: true, prize: "15,000 جنيه + كاسات للتلاتة الأوائل", coverUrl: PHOTOS.indoor,
    offlineTeams: 4, organizerId: SEED_ORGANIZERS[0]!.id,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000002", slug: "night-padel-tagamoa-dec", shortCode: "p3x9a",
    name: "ليلة بادل التجمع", startsAt: new Date("2026-12-04T21:00:00+02:00"), venue: "بادل هب، التجمع الخامس",
    levelMin: 2.0, levelMax: 2.9, capacity: 8, format: "league", status: "open", featured: true,
    prize: "مضارب وجوايز", coverUrl: PHOTOS.hitting, offlineTeams: 6, organizerId: SEED_ORGANIZERS[0]!.id,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000005", slug: "ladies-open-maadi-dec", shortCode: "h4n7c",
    name: "سيدات أوبن المعادي", startsAt: new Date("2026-12-12T17:00:00+02:00"), venue: "المعادي بادل كلوب",
    levelMin: 1.0, levelMax: 2.9, capacity: 12, format: "groups_knockout", status: "open", featured: true,
    prize: "كاسات وميداليات", coverUrl: PHOTOS.player, offlineTeams: 4, organizerId: SEED_ORGANIZERS[1]!.id,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000006", slug: "beginners-rehab-dec", shortCode: "r6t3w",
    name: "بطولة المبتدئين الرحاب", startsAt: new Date("2026-12-18T16:00:00+02:00"), venue: "الرحاب سبورتس",
    levelMin: 0.0, levelMax: 1.9, capacity: 16, format: "groups_knockout", status: "open",
    coverUrl: PHOTOS.rackets, offlineTeams: 3, organizerId: SEED_ORGANIZERS[2]!.id,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000003", slug: "madinaty-masters-dec", shortCode: "m8d2q",
    name: "مدينتي ماسترز", startsAt: new Date("2026-12-02T18:00:00+02:00"), venue: "كلوب هاوس مدينتي",
    levelMin: 4.0, levelMax: 4.9, capacity: 12, format: "groups_knockout", matchFormat: "bo3", status: "running",
    featured: true, prize: "30,000 جنيه", coverUrl: PHOTOS.overhead, offlineTeams: 12, organizerId: SEED_ORGANIZERS[3]!.id,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000004", slug: "league-winter-october-nov", shortCode: "w2k8r",
    name: "دوري الشتاء، أكتوبر", startsAt: new Date("2026-11-21T17:00:00+02:00"), venue: "أكتوبر بادل بارك",
    levelMin: 1.0, levelMax: 2.4, capacity: 8, format: "league", status: "closed",
    coverUrl: PHOTOS.blueCourt, offlineTeams: 8, organizerId: SEED_ORGANIZERS[2]!.id, champion: "عمر حسن / يوسف نبيل",
  },
];

/** old slug → current slug */
export const SEED_SLUG_HISTORY: Record<string, string> = { "zayed-cup": "cup-sheikh-zayed-dec" };

export const SEED_CHANNELS: Record<string, { label: string; key: string }[]> = {
  "6d0c6b7a-1f2e-4b3c-9a8d-000000000001": [{ label: "جروب النادي", key: "club-group" }, { label: "انستجرام", key: "insta" }],
};

/** Confirmed teams [right, left], entered as real players. */
export const SEED_TEAMS: Record<string, [SeedPlayer, SeedPlayer][]> = {
  "6d0c6b7a-1f2e-4b3c-9a8d-000000000001": [
    [["+201300000001", "كريم عادل", 3.6, "right"], ["+201300000002", "مازن فوزي", 3.4, "left"]],
    [["+201300000003", "أحمد سمير", 3.2, "right"], ["+201300000004", "حسام علي", 3.8, "left"]],
    [["+201300000005", "عمرو طارق", 3.1, "right"], ["+201300000006", "يوسف جمال", 3.5, "left"]],
    [["+201300000007", "زياد مراد", 3.9, "right"], ["+201300000008", "شريف حمدي", 3.0, "left"]],
    [["+201300000009", "مصطفى نادر", 3.3, "right"], ["+201300000010", "إياد خالد", 3.3, "left"]],
  ],
};

/** Example open matches; times are set relative to when the data is loaded. */
export const SEED_MATCHES: { venue: string; court: string; inHours: number; band: [number, number]; players: SeedPlayer[] }[] = [
  { venue: "Padel Hub, New Cairo", court: "3", inHours: 5, band: [3.0, 3.9],
    players: [["+201200000001", "Karim Adel", 3.6, "right"], ["+201200000002", "Omar Sherif", 3.2, "left"], ["+201200000003", "Youssef Gamal", 3.5, "right"]] },
  { venue: "Zayed Padel Club", court: "1", inHours: 7, band: [2.0, 2.9],
    players: [["+201200000004", "Nour Hany", 2.4, "left"]] },
  { venue: "Madinaty Clubhouse", court: "5", inHours: 9, band: [0, 7],
    players: [["+201200000005", "Mazen Fawzy", 4.1, "both"], ["+201200000006", "Hossam Ali", 3.8, "right"]] },
  { venue: "Maadi Padel Club", court: "2", inHours: 26, band: [4.0, 4.9],
    players: [["+201200000007", "Ziad Morad", 4.4, "right"], ["+201200000008", "Sherif Hamdy", 4.6, "left"]] },
];

/** Applications waiting in the demo organizer's inbox. */
export const SEED_APPLICATIONS: { tournamentId: string; a: SeedPlayer; b?: SeedPlayer }[] = [
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000001", "محمد رأفت", 3.4, "right"], b: ["+201100000002", "عمر الشريف", 3.6, "left"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000003", "سيف الدين", 2.6, "left"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000004", "خالد منصور", 3.9, "right"], b: ["+201100000005", "تامر وجيه", 3.8, "right"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000006", "أدهم فريد", 3.1, "both"] },
];
