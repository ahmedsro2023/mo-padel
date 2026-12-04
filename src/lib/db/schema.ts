import { sql } from "drizzle-orm";
import {
  customType, boolean, index, integer, jsonb, numeric, pgEnum, pgTable, smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const sideEnum = pgEnum("play_side", ["right", "left", "both"]);
export const tournamentStatus = pgEnum("tournament_status", ["draft", "pending_review", "open", "running", "closed"]);
export const formatEnum = pgEnum("tournament_format", ["league", "knockout", "groups_knockout"]);
export const matchFormatEnum = pgEnum("match_format", ["oneSet", "bo3"]);
export const approvalMode = pgEnum("approval_mode", ["manual", "auto"]);
export const entryStatus = pgEnum("entry_status", ["pending", "approved", "rejected", "withdrawn"]);
export const registrationType = pgEnum("registration_type", ["single", "team"]);
export const teamStatus = pgEnum("team_status", ["in", "waitlist"]);
export const resultType = pgEnum("result_type", ["played", "walkover", "retired"]);
export const inviteKind = pgEnum("invite_kind", ["partner", "coorg", "scorer"]);
export const orgRole = pgEnum("org_role", ["full", "scorer"]);
/** social: any level, players sign up alone and are accepted at once. competition: levels, approvals, rules. */
export const playType = pgEnum("play_type", ["social", "competition"]);

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const players = pgTable("players", {
  id: id(),
  /** E.164, e.g. +971501234567. Null for organizer-only and example accounts. */
  phone: text("phone").unique(),
  name: text("name").notNull(),
  rating: numeric("rating", { precision: 2, scale: 1, mode: "number" }).notNull(),
  side: sideEnum("side").notNull().default("both"),
  photoUrl: text("photo_url"),
  /** optional; stored lower-case. Players can log in with it instead of the phone. */
  email: text("email"),
  /** scrypt:N:r:p:salt:hash — never the password itself. Null = no password yet (partner-added or older account). */
  passwordHash: text("password_hash"),
  photoId: uuid("photo_id"),
  /** null = shadow account created by a partner, not yet logged in */
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  createdAt: createdAt(),
}, t => [uniqueIndex("players_email_idx").on(t.email)]);

/** Profile photos, resized in the browser, served from /api/player-photo/:id. */
export const playerPhotos = pgTable("player_photos", {
  id: id(),
  playerId: uuid("player_id").notNull().references(() => players.id),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  createdAt: createdAt(),
});

export const organizers = pgTable("organizers", {
  playerId: uuid("player_id").primaryKey().references(() => players.id),
  club: text("club").notNull().default(""),
  /** organizers log in with email + password (players use phone + code) */
  email: text("email").unique(),
  /** scrypt$N$r$p$salt$hash — never the password itself */
  passwordHash: text("password_hash"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  /** can reset any player's password */
  isAdmin: boolean("is_admin").notNull().default(false),
  /** this organizer's WhatsApp message templates (lib/links/templates); null = built-in defaults */
  messageTemplates: jsonb("message_templates").$type<Record<string, string>>(),
  createdAt: createdAt(),
});

export const tournaments = pgTable("tournaments", {
  id: id(),
  slug: text("slug").notNull().unique(),
  shortCode: text("short_code").notNull().unique(),
  name: text("name").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  venue: text("venue").notNull(),
  levelMin: numeric("level_min", { precision: 2, scale: 1, mode: "number" }).notNull(),
  levelMax: numeric("level_max", { precision: 2, scale: 1, mode: "number" }).notNull(),
  teamCap: numeric("team_cap", { precision: 3, scale: 1, mode: "number" }),
  capacity: smallint("capacity").notNull(),
  format: formatEnum("format").notNull(),
  matchFormat: matchFormatEnum("match_format").notNull().default("oneSet"),
  approvalMode: approvalMode("approval_mode").notNull().default("auto"),
  applicationsCloseAt: timestamp("applications_close_at", { withTimezone: true }),
  featured: boolean("featured").notNull().default(false),
  prize: text("prize"),
  coverUrl: text("cover_url"),
  status: tournamentStatus("status").notNull().default("draft"),
  /** main organizer (others in tournament_organizers) */
  organizerId: uuid("organizer_id").references(() => players.id),
  /** teams the organizer registered outside the app */
  offlineTeams: smallint("offline_teams").notNull().default(0),
  champion: text("champion"),
  playType: playType("play_type").notNull().default("competition"),
  /** competition only: shown on the page; players agree to them when signing up */
  rules: text("rules"),
  venueId: uuid("venue_id").references(() => venues.id),
  /** more places for a big event played across several clubs (the main one stays in venueId) */
  extraVenueIds: uuid("extra_venue_ids").array().notNull().default(sql`'{}'::uuid[]`),
  /** demo content: shown with an "Example" tag, can't be applied to; hidden when SHOW_EXAMPLES=0 */
  example: boolean("example").notNull().default(false),
  /** what the event is about, shown on its page */
  description: text("description"),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  /** private: not listed anywhere; only people with the link can see it and sign up */
  isPrivate: boolean("is_private").notNull().default(false),
  /** court names or numbers used on the day */
  courts: text("courts").array().notNull().default(sql`'{}'::text[]`),
  /** categories of one event share a series id; `category` is this one's label (e.g. "Beginners") */
  seriesId: uuid("series_id"),
  category: text("category"),
  /** social: how players sign up — alone, as a pair, or either */
  socialEntry: text("social_entry", { enum: ["solo", "pairs", "both"] }).notNull().default("solo"),
  /** social live day: format, scoring, courts (see lib/engine/social LiveConfig) */
  liveConfig: jsonb("live_config").$type<Record<string, unknown>>(),
  /** draw settings (lib/engine/draw DrawOptions) and when the organizer published it */
  drawConfig: jsonb("draw_config").$type<Record<string, unknown>>(),
  drawPublishedAt: timestamp("draw_published_at", { withTimezone: true }),
  /** organizer's own WhatsApp announcement; placeholders {name} {date} {time} {venue} {level} {places} {link} */
  shareMessage: text("share_message"),
  createdAt: createdAt(),
}, t => [index("tournaments_status_starts_idx").on(t.status, t.startsAt), index("tournaments_series_idx").on(t.seriesId)]);

/** Old slugs keep redirecting forever so shared WhatsApp links never break. */
export const slugHistory = pgTable("slug_history", {
  oldSlug: text("old_slug").primaryKey(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  changedAt: createdAt(),
});

export const tournamentOrganizers = pgTable("tournament_organizers", {
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  role: orgRole("role").notNull().default("full"),
}, t => [uniqueIndex("tournament_organizers_pk").on(t.tournamentId, t.playerId)]);

export const invites = pgTable("invites", {
  id: id(),
  token: text("token").notNull().unique(),
  kind: inviteKind("kind").notNull(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  createdBy: uuid("created_by").notNull().references(() => players.id),
  registrationId: uuid("registration_id").references(() => registrations.id),
  matchId: uuid("match_id").references(() => matches.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const shareChannels = pgTable("share_channels", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  label: text("label").notNull(),
  key: text("key").notNull(),
  createdAt: createdAt(),
}, t => [uniqueIndex("share_channels_key_idx").on(t.tournamentId, t.key)]);

export const linkEvents = pgTable("link_events", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  channelKey: text("channel_key"),
  kind: text("kind", { enum: ["open", "apply"] }).notNull(),
  createdAt: createdAt(),
}, t => [index("link_events_tournament_idx").on(t.tournamentId, t.kind)]);

/** An organizer's saved places, offered again every time they create a tournament. */
export const venues = pgTable("venues", {
  id: id(),
  organizerId: uuid("organizer_id").notNull().references(() => players.id),
  name: text("name").notNull(),
  area: text("area").notNull().default(""),
  /** Google Maps (or any https) link to the place */
  mapUrl: text("map_url"),
  photoId: uuid("photo_id").references(() => venuePhotos.id),
  createdAt: createdAt(),
}, t => [uniqueIndex("venues_org_name_idx").on(t.organizerId, t.name)]);

/** Court photos, resized in the browser before upload and served from /api/venue-photo/:id. */
export const venuePhotos = pgTable("venue_photos", {
  id: id(),
  organizerId: uuid("organizer_id").notNull().references(() => players.id),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  width: smallint("width").notNull(),
  height: smallint("height").notNull(),
  createdAt: createdAt(),
});

export const registrations = pgTable("registrations", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  type: registrationType("type").notNull(),
  createdBy: uuid("created_by").notNull().references(() => players.id),
  channelKey: text("channel_key"),
  /** competition: when the player agreed to the organizer's rules */
  agreedRulesAt: timestamp("agreed_rules_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const entries = pgTable("entries", {
  id: id(),
  registrationId: uuid("registration_id").notNull().references(() => registrations.id),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  status: entryStatus("status").notNull().default("pending"),
  decidedBy: uuid("decided_by").references(() => players.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  note: text("note"),
  createdAt: createdAt(),
}, t => [
  // one active entry per player per tournament
  uniqueIndex("entries_active_idx").on(t.tournamentId, t.playerId).where(sql`status in ('pending','approved')`),
]);

export const teams = pgTable("teams", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  registrationId: uuid("registration_id").references(() => registrations.id),
  sideClash: boolean("side_clash").notNull().default(false),
  rightPlayerId: uuid("right_player_id").notNull().references(() => players.id),
  leftPlayerId: uuid("left_player_id").notNull().references(() => players.id),
  status: teamStatus("status").notNull(),
  seed: smallint("seed"),
  createdFrom: text("created_from", { enum: ["registration", "organizer"] }).notNull(),
  createdAt: createdAt(),
});

export const groups = pgTable("groups", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  name: text("name").notNull(),
  teamIds: uuid("team_ids").array().notNull(),
});

export const matches = pgTable("matches", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  stage: text("stage", { enum: ["group", "league", "r32", "r16", "qf", "sf", "final", "third"] }).notNull(),
  round: smallint("round").notNull(),
  groupId: uuid("group_id").references(() => groups.id),
  court: text("court"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  teamA: uuid("team_a").references(() => teams.id),
  teamB: uuid("team_b").references(() => teams.id),
  resultType: resultType("result_type"),
  sets: jsonb("sets").$type<{ a: number; b: number }[]>(),
  winnerTeamId: uuid("winner_team_id").references(() => teams.id),
  version: integer("version").notNull().default(0),
  /** knockout: the winner goes to this match, in slot a or b */
  nextMatchId: uuid("next_match_id"),
  nextSlot: text("next_slot", { enum: ["a", "b"] }),
  /** knockout slots filled from the groups or league: "1A", "2B", "3#1" (best third), "L2" */
  sourceA: text("source_a"),
  sourceB: text("source_b"),
});

/** Append-only. Rendered in the viewer's language from action + payload. */
export const activityLog = pgTable("activity_log", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  actorType: text("actor_type", { enum: ["player", "organizer", "system"] }).notNull(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, t => [index("activity_log_tournament_idx").on(t.tournamentId, t.createdAt)]);

/** Login codes: only the hash is stored. One row per phone. */
export const otpCodes = pgTable("otp_codes", {
  phone: text("phone").primaryKey(),
  codeHash: text("code_hash").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: smallint("attempts").notNull().default(0),
});

export type SeatJson =
  | { kind: "empty" }
  | { kind: "player"; player: { id: string; rating: number; side: "right" | "left" | "both" } }
  | { kind: "hold"; byId: string; token: string; expiresAt: string };

/** Open (pickup) matches: four seats kept together, locked per row on change. */
export const openMatches = pgTable("open_matches", {
  id: id(),
  code: text("code").notNull().unique(),
  createdBy: uuid("created_by").notNull().references(() => players.id),
  venue: text("venue").notNull(),
  court: text("court").notNull().default(""),
  note: text("note").notNull().default(""),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  levelMin: numeric("level_min", { precision: 2, scale: 1, mode: "number" }).notNull(),
  levelMax: numeric("level_max", { precision: 2, scale: 1, mode: "number" }).notNull(),
  seats: jsonb("seats").$type<Record<"aRight" | "aLeft" | "bRight" | "bLeft", SeatJson>>().notNull(),
  status: text("status", { enum: ["pending", "open", "cancelled"] }).notNull().default("open"),
  example: boolean("example").notNull().default(false),
  createdAt: createdAt(),
}, t => [index("open_matches_starts_idx").on(t.status, t.startsAt)]);

/** Players on the day of a social event: signed-up players plus walk-ins the organizer adds. */
export const livePlayers = pgTable("live_players", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  /** null = walk-in without an account */
  playerId: uuid("player_id").references(() => players.id),
  name: text("name").notNull(),
  rating: numeric("rating", { precision: 2, scale: 1, mode: "number" }).notNull(),
  checkedIn: boolean("checked_in").notNull().default(false),
  /** false = left early; no more rounds, results stay */
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, t => [uniqueIndex("live_players_player_idx").on(t.tournamentId, t.playerId)]);

/** One match on one court in one round. Scores null until entered. */
export const liveMatches = pgTable("live_matches", {
  id: id(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id),
  round: smallint("round").notNull(),
  court: smallint("court").notNull(),
  a1: uuid("a1").notNull().references(() => livePlayers.id),
  a2: uuid("a2").notNull().references(() => livePlayers.id),
  b1: uuid("b1").notNull().references(() => livePlayers.id),
  b2: uuid("b2").notNull().references(() => livePlayers.id),
  scoreA: smallint("score_a"),
  scoreB: smallint("score_b"),
  /** bumped on every score change, so two phones can't overwrite each other */
  version: integer("version").notNull().default(0),
  createdAt: createdAt(),
}, t => [uniqueIndex("live_matches_slot_idx").on(t.tournamentId, t.round, t.court)]);
