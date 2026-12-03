import type { tournaments } from "@/lib/db/schema";

export type TournamentRow = typeof tournaments.$inferSelect;
export type TournamentStatus = TournamentRow["status"];

/** A tournament row plus its main organizer's display name. */
export interface TournamentRecord extends TournamentRow {
  organizerName: string;
}

/** What pages need: the record plus the live count of confirmed teams. */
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
