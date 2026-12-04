import type { tournaments } from "@/lib/db/schema";

export type TournamentRow = typeof tournaments.$inferSelect;
export type TournamentStatus = TournamentRow["status"];

/** A tournament row plus its main organizer's display name. */
export interface TournamentRecord extends TournamentRow {
  organizerName: string;
  /** the main organizer's WhatsApp templates (null = defaults) */
  organizerTemplates: Record<string, string> | null;
}

/** What pages need: the record plus the live count of confirmed teams. */
export interface TournamentView extends TournamentRecord {
  confirmedTeams: number;
  /** saved places (main first) with map links; empty for events typed in by hand */
  places?: { name: string; map: string | null }[];
  /** social: players signed up (social tournaments count players, 2 per team place) */
  confirmedPlayers: number;
}

export interface TeamView {
  id: string;
  right: { name: string; rating: number };
  left: { name: string; rating: number };
}

export type SlugLookup =
  | { kind: "found"; tournament: TournamentView }
  | { kind: "moved"; slug: string }
  | { kind: "missing" };

type Spots = Pick<TournamentView, "capacity" | "confirmedTeams"> & Partial<Pick<TournamentView, "playType" | "confirmedPlayers">>;
/** Places taken and in total: players for social play, teams for competition. */
export const filled = (t: Spots) =>
  t.playType === "social" ? { n: t.confirmedPlayers ?? 0, c: t.capacity * 2 } : { n: t.confirmedTeams, c: t.capacity };
export const placesLeft = (t: Spots) => { const f = filled(t); return Math.max(0, f.c - f.n); };
