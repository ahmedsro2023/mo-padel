import { getT } from "@/i18n/server";
import type { TournamentStatus } from "@/lib/data/types";

/** Server-only: reads the visitor's language. */
const PILL: Record<TournamentStatus, string> = {
  draft: "bg-ink/5 text-muted",
  pending_review: "bg-warn-bg text-warn",
  open: "bg-ok-bg text-ok",
  running: "bg-[#e6ecff] text-blue",
  closed: "bg-ink/5 text-muted",
};

export async function StatusPill({ status, full, onDark }: { status: TournamentStatus; full?: boolean; onDark?: boolean }) {
  const t = await getT();
  const label = full && status === "open" ? t.status.full : t.status[status];
  const cls = onDark ? "bg-white/15 text-white backdrop-blur-md" : PILL[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>
      {status === "running" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {label}
    </span>
  );
}
