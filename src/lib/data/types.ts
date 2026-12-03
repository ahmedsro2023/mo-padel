import type { tournaments } from "@/lib/db/schema";

export type TournamentRow = typeof tournaments.$inferSelect;
export type TournamentStatus = TournamentRow["status"];

/** What the dev store keeps per tournament (the DB derives organizer and counts by joins). */
export interface TournamentRecord extends TournamentRow {
  /** Teams confirmed outside this store (seed data). */
  baseTeams: number;
  organizerId: string | null;
  organizerName: string;
  champion?: string;
}

/** What public pages need: the row plus counts derived from teams. */
export interface TournamentView extends TournamentRecord {
  confirmedTeams: number;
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

export const placesLeft = (t: Pick<TournamentView, "capacity" | "confirmedTeams">) =>
  Math.max(0, t.capacity - t.confirmedTeams);
