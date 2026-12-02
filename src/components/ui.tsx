import type { ReactNode } from "react";
import { t } from "@/i18n";
import type { TournamentStatus } from "@/lib/data/types";

/** Numbers, scores, phones and Latin text inside Arabic copy. */
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

const PILL: Record<TournamentStatus, string> = {
  draft: "bg-ink/5 text-muted",
  pending_review: "bg-warn-bg text-warn",
  open: "bg-ok-bg text-ok",
  running: "bg-[#e6ecff] text-blue",
  closed: "bg-ink/5 text-muted",
};

export function StatusPill({ status, full, onBlue }: { status: TournamentStatus; full?: boolean; onBlue?: boolean }) {
  const label = full && status === "open" ? t.status.full : t.status[status];
  const cls = onBlue ? "bg-white/15 text-white" : PILL[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>
      {status === "running" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {label}
    </span>
  );
}

export function CapacityBar({ value, max, onBlue }: { value: number; max: number; onBlue?: boolean }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`cap ${onBlue ? "on-blue" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

type IconName = "back" | "copy" | "share" | "wa" | "check" | "pin" | "trophy";
const PATHS: Record<IconName, string> = {
  back: "M15 6l-6 6 6 6",
  copy: "M9 9h12v12H9zM5 15V5a2 2 0 0 1 2-2h10",
  share: "M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5",
  wa: "M20 12a8 8 0 0 1-11.8 7L4 20l1-4.1A8 8 0 1 1 20 12z",
  check: "M5 12l5 5 9-10",
  pin: "M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3",
};
export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} flex-none rtl:[&.flip]:-scale-x-100`} fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
