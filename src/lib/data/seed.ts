import type { TeamView, TournamentView } from "./types";

/**
 * Example data used until Supabase is connected (DATABASE_URL unset).
 * Shapes match the Drizzle rows so swapping the source changes nothing upstream.
 */
const base = {
  teamCap: null, matchFormat: "oneSet", approvalMode: "auto", applicationsCloseAt: null,
  featured: false, prize: null, coverUrl: null, createdAt: new Date("2026-11-20T10:00:00Z"),
} as const;

export const SEED_TOURNAMENTS: TournamentView[] = [
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000001", slug: "cup-sheikh-zayed-dec", shortCode: "k7q2m",
    name: "كأس الشيخ زايد", startsAt: new Date("2026-12-10T19:00:00+02:00"), venue: "نادي الشيخ زايد",
    levelMin: 3.0, levelMax: 3.9, teamCap: 7.3, capacity: 16, format: "groups_knockout", status: "open",
    featured: true, prize: "كاسات وجوايز للتلاتة الأوائل", confirmedTeams: 11, organizerName: "ياسر",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000002", slug: "night-padel-tagamoa-dec", shortCode: "p3x9a",
    name: "ليلة بادل التجمع", startsAt: new Date("2026-12-04T21:00:00+02:00"), venue: "بادل هب، التجمع الخامس",
    levelMin: 2.0, levelMax: 2.9, capacity: 8, format: "league", status: "open", featured: true,
    confirmedTeams: 7, organizerName: "ياسر",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000003", slug: "madinaty-masters-dec", shortCode: "m8d2q",
    name: "مدينتي ماسترز", startsAt: new Date("2026-12-02T18:00:00+02:00"), venue: "كلوب هاوس مدينتي",
    levelMin: 4.0, levelMax: 4.9, capacity: 12, format: "groups_knockout", matchFormat: "bo3", status: "running",
    featured: true, confirmedTeams: 12, organizerName: "منى",
  },
  {
    ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-000000000004", slug: "league-winter-october-nov", shortCode: "w2k8r",
    name: "دوري الشتاء، أكتوبر", startsAt: new Date("2026-11-21T17:00:00+02:00"), venue: "أكتوبر بادل بارك",
    levelMin: 1.0, levelMax: 2.4, capacity: 8, format: "league", status: "closed",
    confirmedTeams: 8, organizerName: "كريم", champion: "عمر حسن / يوسف نبيل",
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
