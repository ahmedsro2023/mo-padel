import { randomUUID } from "node:crypto";
import type { OtpRecord } from "@/lib/auth/otp";
import type { PlaySide } from "@/lib/engine/pairing";

/** In-memory mirror of the Drizzle tables the apply flow touches. Swapped for Postgres later. */
export interface Player { id: string; phone: string | null; name: string; rating: number; side: PlaySide; claimedAt: Date | null; createdAt: Date }
export interface Registration {
  id: string; tournamentId: string; type: "single" | "team"; createdBy: string; channelKey: string | null;
  /** competition with rules: when the player ticked "I agree to the rules" */
  agreedRulesAt: Date | null; createdAt: Date;
}
export type EntryStatus = "pending" | "approved" | "rejected" | "withdrawn";
export interface Entry {
  id: string; registrationId: string; tournamentId: string; playerId: string; status: EntryStatus;
  decidedBy: string | null; decidedAt: Date | null; createdAt: Date;
}
export interface Team {
  id: string; tournamentId: string; registrationId: string; rightPlayerId: string; leftPlayerId: string;
  status: "in" | "waitlist"; sideClash: boolean; createdAt: Date;
}
export interface Invite {
  id: string; token: string; kind: "partner"; tournamentId: string; createdBy: string; registrationId: string;
  expiresAt: Date; usedAt: Date | null;
}
export interface Activity {
  id: string; tournamentId: string; actorType: "player" | "organizer" | "system"; actorId: string | null;
  action: string; payload: Record<string, unknown>; createdAt: Date;
}
export interface ApplyTournament {
  id: string; slug: string; name: string; status: "draft" | "pending_review" | "open" | "running" | "closed";
  startsAt: Date; levelMin: number; levelMax: number; teamCap: number | null; capacity: number;
  approvalMode: "manual" | "auto";
  /** social: anyone, any level, alone, accepted at once. competition: levels, approvals, rules. */
  playType: "social" | "competition";
  /** competition rules players must agree to (null or empty = none) */
  rules: string | null;
  /** sign-up closes at this time (null = when the event starts) */
  closesAt?: Date | null;
  /** social only: sign up alone, as a pair, or either */
  socialEntry?: "solo" | "pairs" | "both";
  /** Teams confirmed before this store existed (seed data). */
  baseTeams: number;
}

export interface Store {
  tournaments: Map<string, ApplyTournament>;
  players: Map<string, Player>;
  registrations: Map<string, Registration>;
  entries: Map<string, Entry>;
  teams: Map<string, Team>;
  invites: Map<string, Invite>;
  otps: Map<string, OtpRecord>;
  activity: Activity[];
  id: () => string;
  now: () => Date;
}

export function createStore(opts: { tournaments?: ApplyTournament[]; now?: () => Date; id?: () => string } = {}): Store {
  return {
    tournaments: new Map((opts.tournaments ?? []).map(t => [t.id, t])),
    players: new Map(),
    registrations: new Map(),
    entries: new Map(),
    teams: new Map(),
    invites: new Map(),
    otps: new Map(),
    activity: [],
    id: opts.id ?? randomUUID,
    now: opts.now ?? (() => new Date()),
  };
}
