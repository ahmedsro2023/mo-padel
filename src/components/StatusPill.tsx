import { getT } from "@/i18n/server";
import type { TournamentStatus } from "@/lib/data/types";

/** Server-only: reads the visitor's language. */
const PILL: Record<TournamentStatus, string> = {
  draft: "bg-[#e8ecf6] text-[#44506f]",
  pending_review: "bg-warn-bg text-warn",
  open: "bg-ok-bg text-ok",
  running: "bg-[#e6ecff] text-[#1f3fd0]",
  closed: "bg-[#e8ecf6] text-[#44506f]",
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

/** Marks demo content so nobody mistakes it for a real event. */
export async function ExampleTag({ onDark }: { onDark?: boolean }) {
  const t = await getT();
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${onDark ? "bg-neon text-ink" : "bg-ink text-neon"}`}>
      {t.example.tag}
    </span>
  );
}

export async function ExampleNote({ kind }: { kind: "tournament" | "match" }) {
  const t = await getT();
  return <p className="rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-white"><span className="text-neon">{t.example.tag}:</span> {t.example[kind]}</p>;
}

/** Social or Competition, so players know at a glance whether levels and rules apply. */
export async function PlayTypeTag({ type, league, onDark }: { type: "social" | "competition"; league?: boolean; onDark?: boolean }) {
  const t = await getT();
  const social = type === "social";
  const cls = social
    ? onDark ? "bg-[#2fd27a] text-ink" : "bg-ok-bg text-[#0b5a30]"
    : onDark ? "bg-white/20 text-white backdrop-blur-md" : "bg-blue/10 text-blue";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${cls}`}>
      {social ? t.play.socialBadge : league ? t.ev.league : t.play.competitionBadge}
    </span>
  );
}

/** Type (social / tournament / league), then category, draft and private when they apply. */
export async function EventTags({ x, onDark }: {
  x: { playType: "social" | "competition"; format: string; category: string | null; status: string; isPrivate: boolean }; onDark?: boolean;
}) {
  const t = await getT();
  const cls = `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${onDark ? "bg-white/20 text-white backdrop-blur-md" : "bg-ink/5 text-ink"}`;
  return (
    <>
      <PlayTypeTag type={x.playType} league={x.format === "league"} onDark={onDark} />
      {x.category && <span className={cls}>{x.category}</span>}
      {x.isPrivate && <span className={cls}>{t.ev.privateTag}</span>}
    </>
  );
}
