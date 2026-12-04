import { UTC_OFFSET } from "@/lib/region";
import { DEFAULT_RULES } from "@/content/padel-rules";
import { PHOTOS } from "./photos";
import type { TournamentRow } from "./types";

/**
 * Example content, all in Azizi communities in Dubai. Every tournament and match is flagged
 * `example`: it shows an "Example" tag and can't be joined. SHOW_EXAMPLES=0 hides them all.
 *
 * Loaded into an empty database: always for the local PGlite database, on Supabase when SEED_DEMO=1.
 * Example players have no real phone number (ids like "example:7"), so no one can ever log in as them.
 */
type Side = "right" | "left" | "both";
export type SeedPlayer = [id: string, name: string, rating: number, side: Side];

/** The organizer of every example. Logs in at /login with the email; the password hash comes from DEMO_ORG_PASSWORD_HASH. */
export const DEMO_ORGANIZER = {
  id: "00000000-0000-4000-8000-000000000001", email: "mo@gmail.com", name: "Mo", club: "Mo Padel",
};

const DAY = 86_400_000;
/** The next given weekday (0 = Sunday … 6 = Saturday) at least `minDays` away, at hh:mm Dubai time. */
function next(weekday: number, hhmm: string, minDays = 1): Date {
  for (let d = minDays; d < minDays + 7; d++) {
    const x = at(d, hhmm);
    const wd = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(x) + "T12:00:00Z").getUTCDay();
    if (wd === weekday) return x;
  }
  return at(minDays, hhmm);
}
/** A date `days` from now at hh:mm Dubai time. */
function at(days: number, hhmm: string): Date {
  const d = new Date(Date.now() + days * DAY);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(d);
  return new Date(`${ymd}T${hhmm}:00${UTC_OFFSET}`);
}

const base = {
  teamCap: null, matchFormat: "oneSet", approvalMode: "auto", applicationsCloseAt: null,
  featured: false, prize: null, champion: null, offlineTeams: 0, example: true, createdAt: new Date(),
  organizerId: DEMO_ORGANIZER.id, playType: "competition", rules: DEFAULT_RULES.en, venueId: null,
} as const;
/** Social nights: no levels, no approvals, no rules; players sign up alone and are mixed on the day. */
const social = { playType: "social", rules: null, levelMin: 0, levelMax: 7, approvalMode: "auto" } as const;

/** The example organizer's saved places (fixed ids so they can be loaded again). */
export const SEED_VENUES = [
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b1", name: "Azizi Riviera, Meydan", area: "Meydan", q: "Azizi Riviera Meydan Dubai" },
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b2", name: "Azizi Riviera Courts, Meydan", area: "Meydan", q: "Azizi Riviera Meydan Dubai" },
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b3", name: "Azizi Venice, Dubai South", area: "Dubai South", q: "Azizi Venice Dubai South" },
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b4", name: "Azizi Farishta, Al Furjan", area: "Al Furjan", q: "Azizi Farishta Al Furjan Dubai" },
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b5", name: "Azizi Beach Oasis, Dubai Studio City", area: "Dubai Studio City", q: "Azizi Beach Oasis Dubai Studio City" },
  { id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000b6", name: "Azizi Mina, Palm Jumeirah", area: "Palm Jumeirah", q: "Azizi Mina Palm Jumeirah" },
].map(v => ({ ...v, mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.q)}` }));

export const T_RIVIERA = "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a1";
export const T_MEYDAN = "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a2";

export function seedTournaments(): TournamentRow[] {
  const venueOf = (name: string) => SEED_VENUES.find(v => v.name === name)?.id ?? null;
  return ([
    {
      ...base, id: T_RIVIERA, slug: "azizi-riviera-open", shortCode: "rv7k2",
      name: "Azizi Riviera Open", startsAt: at(7, "19:00"), venue: "Azizi Riviera, Meydan",
      levelMin: 3.0, levelMax: 3.9, teamCap: 7.3, capacity: 16, format: "groups_knockout", status: "open",
      approvalMode: "manual", featured: true, prize: "AED 5,000 + trophies", coverUrl: PHOTOS.indoor, offlineTeams: 2,
    },
    {
      ...base, id: T_MEYDAN, slug: "meydan-friday-night", shortCode: "md3x9",
      name: "Meydan Friday Night Padel", startsAt: next(5, "21:00"), venue: "Azizi Riviera Courts, Meydan",
      ...social, capacity: 8, format: "league", status: "open", featured: true,
      prize: "Rackets and padel store vouchers", coverUrl: PHOTOS.celebration, offlineTeams: 3,
    },
    {
      ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a3", slug: "azizi-venice-ladies-open", shortCode: "vn4h7",
      name: "Azizi Venice Ladies Open", startsAt: at(9, "17:00"), venue: "Azizi Venice, Dubai South",
      levelMin: 1.0, levelMax: 2.9, capacity: 12, format: "groups_knockout", status: "open", featured: true,
      prize: "Trophies and medals", coverUrl: PHOTOS.player, offlineTeams: 4,
    },
    {
      ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a4", slug: "beginners-saturday-al-furjan", shortCode: "fj6t3",
      name: "Beginners Saturday", startsAt: next(6, "10:00", 3), venue: "Azizi Farishta, Al Furjan",
      ...social, capacity: 16, format: "groups_knockout", status: "open",
      prize: "Medals for the top 3", coverUrl: PHOTOS.socialGroup, offlineTeams: 5,
    },
    {
      ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a5", slug: "beach-oasis-masters", shortCode: "bo8m2",
      name: "Beach Oasis Masters", startsAt: at(0, "18:00"), venue: "Azizi Beach Oasis, Dubai Studio City",
      levelMin: 4.0, levelMax: 4.9, capacity: 12, format: "groups_knockout", matchFormat: "bo3", status: "running",
      featured: true, prize: "AED 10,000", coverUrl: PHOTOS.overhead, offlineTeams: 12,
    },
    {
      ...base, id: "6d0c6b7a-1f2e-4b3c-9a8d-0000000000a6", slug: "azizi-mina-winter-league", shortCode: "mn2w8",
      name: "Winter League", startsAt: at(-12, "17:00"), venue: "Azizi Mina, Palm Jumeirah",
      levelMin: 1.0, levelMax: 2.4, capacity: 8, format: "league", status: "closed",
      coverUrl: PHOTOS.mixedPair, offlineTeams: 8, champion: "Omar Haddad / Yousef Nasser",
    },
  ] as TournamentRow[]).map(t => ({ ...t, venueId: venueOf(t.venue) }));
}

export const SEED_SLUG_HISTORY: Record<string, string> = { "riviera-open": "azizi-riviera-open" };

export const SEED_CHANNELS: Record<string, { label: string; key: string }[]> = {
  [T_RIVIERA]: [{ label: "Riviera residents group", key: "riviera-residents" }, { label: "Instagram", key: "insta" }],
};

const p = (n: number, name: string, rating: number, side: Side): SeedPlayer => [`example:${n}`, name, rating, side];

/** Confirmed teams [right, left]. */
export const SEED_TEAMS: Record<string, [SeedPlayer, SeedPlayer][]> = {
  [T_RIVIERA]: [
    [p(1, "Karim Adel", 3.6, "right"), p(2, "Mazen Fawzy", 3.4, "left")],
    [p(3, "James Carter", 3.2, "right"), p(4, "Rahul Mehta", 3.8, "left")],
    [p(5, "Omar Haddad", 3.1, "right"), p(6, "Lucas Martin", 3.5, "left")],
    [p(7, "Ziad Mourad", 3.9, "right"), p(8, "Daniel Reyes", 3.0, "left")],
    [p(9, "Faisal Al Mansoori", 3.3, "right"), p(10, "Tom Walsh", 3.3, "left")],
  ],
  [T_MEYDAN]: [
    [p(11, "Sara Khalil", 2.6, "right"), p(12, "Nadia Farouk", 2.4, "left")],
    [p(13, "Marco Rossi", 2.8, "right"), p(14, "Ali Raza", 2.2, "left")],
  ],
};

/** Applications waiting in the organizer's inbox. */
export const SEED_APPLICATIONS: { tournamentId: string; a: SeedPlayer; b?: SeedPlayer }[] = [
  { tournamentId: T_RIVIERA, a: p(21, "Hassan Al Zaabi", 3.4, "right"), b: p(22, "Chris Evans", 3.6, "left") },
  { tournamentId: T_RIVIERA, a: p(23, "Youssef Nasser", 2.6, "left") },
  { tournamentId: T_RIVIERA, a: p(24, "Khalid Mansour", 3.9, "right"), b: p(25, "Tamer Wagih", 3.8, "right") },
  { tournamentId: T_RIVIERA, a: p(26, "Adam Novak", 3.1, "both") },
];

/** Example open matches; times are hours from when the data is loaded. */
export const SEED_MATCHES: { venue: string; court: string; inHours: number; band: [number, number]; players: SeedPlayer[] }[] = [
  { venue: "Azizi Riviera, Meydan", court: "1", inHours: 4, band: [3.0, 3.9],
    players: [p(31, "Karim Adel", 3.6, "right"), p(32, "Omar Sherif", 3.2, "left"), p(33, "Lucas Martin", 3.5, "right")] },
  { venue: "Azizi Riviera, Meydan", court: "3", inHours: 6, band: [2.0, 2.9],
    players: [p(34, "Nour Hany", 2.4, "left")] },
  { venue: "Azizi Venice, Dubai South", court: "2", inHours: 8, band: [0, 7],
    players: [p(35, "Mazen Fawzy", 4.1, "both"), p(36, "Rahul Mehta", 3.8, "right")] },
  { venue: "Azizi Farishta, Al Furjan", court: "1", inHours: 22, band: [1.0, 1.9],
    players: [p(37, "Emma Clarke", 1.5, "right"), p(38, "Layla Hassan", 1.2, "left")] },
  { venue: "Azizi Beach Oasis, Dubai Studio City", court: "2", inHours: 27, band: [4.0, 4.9],
    players: [p(39, "Ziad Mourad", 4.4, "right"), p(40, "Daniel Reyes", 4.6, "left"), p(41, "Faisal Al Mansoori", 4.2, "left")] },
  { venue: "Azizi Mina, Palm Jumeirah", court: "1", inHours: 30, band: [2.5, 3.5],
    players: [p(42, "Sara Khalil", 2.9, "right")] },
];
