import type { SeatKey } from "@/lib/matches/engine";

export type SeatView =
  | { kind: "player"; name: string; initials: string; rating: number; me: boolean }
  | { kind: "hold" }
  | { kind: "open" };

export interface CourtLabels { open: string; held: string; right: string; left: string; even: string }

/**
 * Two pairs facing across the net. The net is the balance meter:
 * each pair's half is as wide as its chance to win, so a centred net means a fair game.
 */
export function Court({ seats, pA, labels, highlight, size = "md" }: {
  seats: Record<SeatKey, SeatView>;
  pA: number;
  labels: CourtLabels;
  highlight?: SeatKey;
  size?: "md" | "lg";
}) {
  const a = Math.min(70, Math.max(30, Math.round(pA * 100)));
  const even = Math.abs(pA - 0.5) < 0.04;
  const h = size === "lg" ? "h-52" : "h-40";

  return (
    <figure className="m-0">
      <div className={`relative flex ${h} overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#2a4cff,#1638E8_50%,#0A1A5C)] shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]`}>
        {/* service lines */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[14px] border border-white/20" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-white/15" />
        <Half seats={[seats.aRight, seats.aLeft]} keys={["aRight", "aLeft"]} width={a} labels={labels} highlight={highlight} />
        {/* the net */}
        <div aria-hidden="true" className="relative z-10 w-1 flex-none bg-gradient-to-b from-white/30 via-white to-white/30 shadow-[0_0_18px_rgb(214_255_46/0.9)] transition-[margin] duration-700">
          <span className={`absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${even ? "bg-neon" : "bg-white"}`} />
        </div>
        <Half seats={[seats.bRight, seats.bLeft]} keys={["bRight", "bLeft"]} width={100 - a} labels={labels} highlight={highlight} />
      </div>
      <figcaption className="mt-1.5 flex justify-between px-1 text-xs font-bold text-muted">
        <span className="num" dir="ltr">{Math.round(pA * 100)}%</span>
        {even && <span className="text-ok">{labels.even}</span>}
        <span className="num" dir="ltr">{100 - Math.round(pA * 100)}%</span>
      </figcaption>
    </figure>
  );
}

function Half({ seats, keys, width, labels, highlight }: {
  seats: [SeatView, SeatView]; keys: [SeatKey, SeatKey]; width: number; labels: CourtLabels; highlight?: SeatKey;
}) {
  return (
    <div className="relative flex flex-col justify-around px-2 transition-[flex-basis] duration-700" style={{ flexBasis: `${width}%` }}>
      {seats.map((s, i) => (
        <SeatBadge key={keys[i]} seat={s} side={i === 0 ? labels.right : labels.left} labels={labels} lit={highlight === keys[i]} />
      ))}
    </div>
  );
}

function SeatBadge({ seat, side, labels, lit }: { seat: SeatView; side: string; labels: CourtLabels; lit: boolean }) {
  const ring = lit ? "ring-4 ring-neon" : "";
  if (seat.kind === "player") return (
    <div className="flex min-w-0 items-center justify-center gap-2 text-white">
      <span className={`grid size-10 flex-none place-items-center rounded-full text-xs font-bold ${seat.me ? "bg-neon text-ink" : "bg-white text-deep"} ${ring}`}>
        {seat.initials}
      </span>
      <span className="min-w-0 leading-tight">
        <b className="block truncate text-[13px]">{seat.name}</b>
        <small className="text-[11px] text-white/70">{side} · <bdi dir="ltr">{seat.rating.toFixed(1)}</bdi></small>
      </span>
    </div>
  );
  const held = seat.kind === "hold";
  return (
    <div className="flex items-center justify-center gap-2 text-white/80">
      <span className={`grid size-10 flex-none place-items-center rounded-full border-2 ${held ? "border-solid border-white/50 bg-white/10" : "border-dashed border-white/50"} ${lit ? "border-neon bg-neon/20 ring-4 ring-neon/40" : ""}`}>
        {held ? (
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
        ) : <span className="text-lg leading-none">+</span>}
      </span>
      <span className="text-[12px] leading-tight"><b className="block">{held ? labels.held : labels.open}</b><small className="text-white/60">{side}</small></span>
    </div>
  );
}
