import type { tournaments } from "@/lib/db/schema";

export type TournamentRow = typeof tournaments.$inferSelect;
export type TournamentStatus = TournamentRow["status"];

/** What public pages need: the row plus counts derived from teams/matches. */
export interface TournamentView extends TournamentRow {
  confirmedTeams: number;
  organizerName: string;
  champion?: string;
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
