import { PHOTOS } from "./photos";
import type { TeamView, TournamentRecord } from "./types";

/**
 * Example data used until Supabase is connected.
 * Demo organizer: log in at /org/login with 01000000000 (the dev code shows in the sheet).
 */
export const DEMO_ORGANIZER = { id: "org-demo-0001", phone: "+201000000000", name: "ياسر حمدي", club: "نادي الشيخ زايد" };

const base = {
  teamCap: null, matchFormat: "oneSet", approvalMode: "auto", applicationsCloseAt: null,
  featured: false, prize: null, createdAt: new Date("2026-11-20T10:00:00Z"),
  organizerId: null as string | null,
} as const;

export const SEED_TOURNAMENTS: TournamentRecord[] = [
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", slug: "cup-sheikh-zayed-dec", shortCode: "k7q2m",
    name: "كأس الشيخ زايد", startsAt: new Date("2026-12-10T19:00:00+02:00"), venue: "نادي الشيخ زايد",
    levelMin: 3.0, levelMax: 3.9, teamCap: 7.3, capacity: 16, format: "groups_knockout", status: "open",
    approvalMode: "manual", featured: true, prize: "15,000 جنيه + كاسات للتلاتة الأوائل", coverUrl: PHOTOS.indoor,
    baseTeams: 9, organizerId: DEMO_ORGANIZER.id, organizerName: DEMO_ORGANIZER.name,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000002", slug: "night-padel-tagamoa-dec", shortCode: "p3x9a",
    name: "ليلة بادل التجمع", startsAt: new Date("2026-12-04T21:00:00+02:00"), venue: "بادل هب، التجمع الخامس",
    levelMin: 2.0, levelMax: 2.9, capacity: 8, format: "league", status: "open", featured: true,
    prize: "مضارب وجوايز", coverUrl: PHOTOS.hitting,
    baseTeams: 6, organizerId: DEMO_ORGANIZER.id, organizerName: DEMO_ORGANIZER.name,
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000005", slug: "ladies-open-maadi-dec", shortCode: "h4n7c",
    name: "سيدات أوبن المعادي", startsAt: new Date("2026-12-12T17:00:00+02:00"), venue: "المعادي بادل كلوب",
    levelMin: 1.0, levelMax: 2.9, capacity: 12, format: "groups_knockout", status: "open", featured: true,
    prize: "كاسات وميداليات", coverUrl: PHOTOS.player, baseTeams: 4, organizerName: "سارة عادل",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000006", slug: "beginners-rehab-dec", shortCode: "r6t3w",
    name: "بطولة المبتدئين الرحاب", startsAt: new Date("2026-12-18T16:00:00+02:00"), venue: "الرحاب سبورتس",
    levelMin: 0.0, levelMax: 1.9, capacity: 16, format: "groups_knockout", status: "open",
    coverUrl: PHOTOS.rackets, baseTeams: 3, organizerName: "كريم فؤاد",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000003", slug: "madinaty-masters-dec", shortCode: "m8d2q",
    name: "مدينتي ماسترز", startsAt: new Date("2026-12-02T18:00:00+02:00"), venue: "كلوب هاوس مدينتي",
    levelMin: 4.0, levelMax: 4.9, capacity: 12, format: "groups_knockout", matchFormat: "bo3", status: "running",
    featured: true, prize: "30,000 جنيه", coverUrl: PHOTOS.overhead, baseTeams: 12, organizerName: "منى السيد",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000004", slug: "league-winter-october-nov", shortCode: "w2k8r",
    name: "دوري الشتاء، أكتوبر", startsAt: new Date("2026-11-21T17:00:00+02:00"), venue: "أكتوبر بادل بارك",
    levelMin: 1.0, levelMax: 2.4, capacity: 8, format: "league", status: "closed",
    coverUrl: PHOTOS.blueCourt, baseTeams: 8, organizerName: "كريم فؤاد", champion: "عمر حسن / يوسف نبيل",
  },
];

/** old slug → current slug */
export const SEED_SLUG_HISTORY: Record<string, string> = { "zayed-cup": "cup-sheikh-zayed-dec" };

const team = (id: string, r: [string, number], l: [string, number]): TeamView => ({
  id, right: { name: r[0], rating: r[1] }, left: { name: l[0], rating: l[1] },
});

export const SEED_TEAMS: Record<string, TeamView[]> = {
  "6d0c6b7a-1f2e-4b3c-9a8d-000000000001": [
    team("a1", ["كريم عادل", 3.6], ["مازن فوزي", 3.4]),
    team("a2", ["أحمد سمير", 3.2], ["حسام علي", 3.8]),
    team("a3", ["عمرو طارق", 3.1], ["يوسف جمال", 3.5]),
    team("a4", ["زياد مراد", 3.9], ["شريف حمدي", 3.0]),
    team("a5", ["مصطفى نادر", 3.3], ["إياد خالد", 3.3]),
  ],
};

type P = [phone: string, name: string, rating: number, side: "right" | "left" | "both"];
/** Example open matches; times are set relative to server start. */
export const SEED_MATCHES: { venue: string; court: string; inHours: number; band: [number, number]; players: P[] }[] = [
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
export const SEED_APPLICATIONS: { tournamentId: string; a: [string, string, number, "right" | "left" | "both"]; b?: [string, string, number, "right" | "left" | "both"] }[] = [
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000001", "محمد رأفت", 3.4, "right"], b: ["+201100000002", "عمر الشريف", 3.6, "left"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000003", "سيف الدين", 2.6, "left"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000004", "خالد منصور", 3.9, "right"], b: ["+201100000005", "تامر وجيه", 3.8, "right"] },
  { tournamentId: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", a: ["+201100000006", "أدهم فريد", 3.1, "both"] },
];
