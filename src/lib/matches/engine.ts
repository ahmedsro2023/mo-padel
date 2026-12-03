/**
 * Open matches: four seats, two pairs, one level band.
 * PURE — no I/O. The "net" on the match card is predictA(): where it sits shows who is favoured.
 */
export type SeatKey = "aRight" | "aLeft" | "bRight" | "bLeft";
export const SEATS: readonly SeatKey[] = ["aRight", "aLeft", "bRight", "bLeft"];

export interface SeatPlayer { id: string; rating: number; side: "right" | "left" | "both" }
export type Seat =
  | { kind: "empty" }
  | { kind: "player"; player: SeatPlayer }
  | { kind: "hold"; byId: string; token: string; expiresAt: Date };

export interface MatchState {
  levelMin: number;
  levelMax: number;
  startsAt: Date;
  seats: Record<SeatKey, Seat>;
}

export const HOLD_MS = 30 * 60_000;
/** Rating points for a ~10:1 favourite. Tuned for the 0–7 scale. */
const SCALE = 1.2;

export const emptyMatch = (m: Omit<MatchState, "seats">): MatchState => ({
  ...m,
  seats: { aRight: { kind: "empty" }, aLeft: { kind: "empty" }, bRight: { kind: "empty" }, bLeft: { kind: "empty" } },
});

export const seatSide = (k: SeatKey): "right" | "left" => (k.endsWith("Right") ? "right" : "left");
export const seatTeam = (k: SeatKey): "a" | "b" => (k.startsWith("a") ? "a" : "b");
export const partnerSeat = (k: SeatKey): SeatKey =>
  (`${seatTeam(k)}${seatSide(k) === "right" ? "Left" : "Right"}`) as SeatKey;

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Chance that pair A beats pair B, from the average levels (logistic, Elo-style). */
export function winChance(a: number[], b: number[]): number {
  return 1 / (1 + 10 ** ((avg(b) - avg(a)) / SCALE));
}

export const placeholderRating = (m: Pick<MatchState, "levelMin" | "levelMax">) => (m.levelMin + m.levelMax) / 2;

const isOpen = (s: Seat, now: Date) => s.kind === "empty" || (s.kind === "hold" && s.expiresAt <= now);

export function openSeats(m: MatchState, now: Date): SeatKey[] {
  return SEATS.filter(k => isOpen(m.seats[k], now));
}

export function playersIn(m: MatchState): SeatPlayer[] {
  return SEATS.flatMap(k => { const s = m.seats[k]; return s.kind === "player" ? [s.player] : []; });
}

/** Chance pair A wins with open or held seats counted at the band's midpoint. */
export function predictA(m: MatchState, _now: Date, extra?: { seat: SeatKey; player: SeatPlayer }): number {
  const r = (k: SeatKey) => {
    if (extra?.seat === k) return extra.player.rating;
    const s = m.seats[k];
    return s.kind === "player" ? s.player.rating : placeholderRating(m);
  };
  return winChance([r("aRight"), r("aLeft")], [r("bRight"), r("bLeft")]);
}

export type JoinBlock = "full" | "out_of_band" | "already_in" | "started";

export function joinCheck(m: MatchState, p: SeatPlayer, now: Date): JoinBlock | null {
  if (now >= m.startsAt) return "started";
  if (playersIn(m).some(x => x.id === p.id)) return "already_in";
  const r = Math.round(p.rating * 10);
  if (r < Math.round(m.levelMin * 10) || r > Math.round(m.levelMax * 10)) return "out_of_band";
  if (openSeats(m, now).length === 0) return "full";
  return null;
}

export interface SeatChoice { seat: SeatKey; pA: number; clash: boolean }

/**
 * Smart seat: among open seats on the player's side, the one that brings the
 * game closest to 50/50. If their side is taken, any open seat, flagged as a clash.
 */
export function bestSeat(m: MatchState, p: SeatPlayer, now: Date): SeatChoice | null {
  const open = openSeats(m, now);
  if (open.length === 0) return null;
  const mine = p.side === "both" ? open : open.filter(k => seatSide(k) === p.side);
  const pool = mine.length ? mine : open;
  const scored = pool
    .map(seat => ({ seat, pA: predictA(m, now, { seat, player: p }) }))
    .sort((x, y) => Math.abs(x.pA - 0.5) - Math.abs(y.pA - 0.5) || SEATS.indexOf(x.seat) - SEATS.indexOf(y.seat));
  const best = scored[0]!;
  return { seat: best.seat, pA: best.pA, clash: mine.length === 0 };
}

/** 0.513 → [51, 49] for the "net" label. */
export const split = (pA: number): [number, number] => {
  const a = Math.round(pA * 100);
  return [a, 100 - a];
};
