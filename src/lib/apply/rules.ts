import { assignSides, type PlaySide } from "@/lib/engine/pairing";
import { inRange } from "@/lib/levels";

export type Warning = "out_of_range" | "partner_out_of_range" | "over_cap" | "side_clash";

interface P { id: string; rating: number; side: PlaySide }
interface T { levelMin: number; levelMax: number; teamCap: number | null }

/** Shown before submit and to the organizer. Never blocks an application. */
export function applicationWarnings(me: P, partner: P | null, t: T): Warning[] {
  const w: Warning[] = [];
  if (!inRange(me.rating, t.levelMin, t.levelMax)) w.push("out_of_range");
  if (partner) {
    if (!inRange(partner.rating, t.levelMin, t.levelMax)) w.push("partner_out_of_range");
    if (t.teamCap != null && Math.round(me.rating * 10) + Math.round(partner.rating * 10) > Math.round(t.teamCap * 10)) {
      w.push("over_cap");
    }
    if (assignSides(me, partner).clash) w.push("side_clash");
  }
  return w;
}

/**
 * Auto mode approves players inside the level range at once.
 * A team over the cap is held for the organizer even in auto mode.
 */
export function autoApproves(t: T & { approvalMode: "manual" | "auto" }, player: P, partner: P | null): boolean {
  if (t.approvalMode !== "auto") return false;
  if (!inRange(player.rating, t.levelMin, t.levelMax)) return false;
  return !(partner && applicationWarnings(player, partner, t).includes("over_cap"));
}
