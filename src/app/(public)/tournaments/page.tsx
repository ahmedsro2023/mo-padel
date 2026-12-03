import type { Metadata } from "next";
import Link from "next/link";
import { TournamentCard } from "@/components/TournamentCard";
import { Container, SectionHead } from "@/components/ui";
import { getT } from "@/i18n/server";
import { listTournaments } from "@/lib/data/tournaments";
import type { TournamentStatus } from "@/lib/data/types";
import { LEVEL_GROUPS } from "@/lib/levels";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.site.allTitle };
}

const STATUSES = ["all", "open", "running", "closed"] as const;
type S = (typeof STATUSES)[number];

export default async function TournamentsPage({ searchParams }: { searchParams: Promise<{ status?: string; level?: string }> }) {
  const t = await getT();
  const sp = await searchParams;
  const status: S = STATUSES.includes(sp.status as S) ? (sp.status as S) : "all";
  const lv = sp.level != null && !Number.isNaN(Number(sp.level)) ? Math.min(7, Math.max(0, Number(sp.level))) : null;
  const list = await listTournaments({ status: status === "all" ? undefined : (status as TournamentStatus), level: lv ?? undefined });

  const href = (p: { status?: S; level?: number | null }) => {
    const q = new URLSearchParams();
    const st = p.status ?? status;
    const l = p.level === undefined ? lv : p.level;
    if (st !== "all") q.set("status", st);
    if (l != null) q.set("level", l.toFixed(1));
    const s = q.toString();
    return s ? `/tournaments?${s}` : "/tournaments";
  };
  const chip = (on: boolean) =>
    `flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white/70"}`;

  return (
    <main>
      <Container className="mt-6">
        <SectionHead title={t.site.allTitle} sub={t.site.allSub} />
        <nav aria-label="status" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
          {STATUSES.map(s => (
            <Link key={s} href={href({ status: s })} scroll={false} aria-current={status === s ? "page" : undefined} className={chip(status === s)}>
              {t.filter[s]}
            </Link>
          ))}
        </nav>
        <nav aria-label="level" className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-0.5">
          <Link href={href({ level: null })} scroll={false} className={chip(lv == null)}>{t.site.anyLevel}</Link>
          {LEVEL_GROUPS.map((g, i) => {
            const v = g.min + 0.5;
            const on = lv != null && lv >= g.min && lv <= g.max + 0.05;
            return <Link key={i} href={href({ level: v })} scroll={false} className={chip(on)}>{t.levels[i]!.name}</Link>;
          })}
        </nav>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(x => <TournamentCard key={x.id} tournament={x} />)}
        </div>
        {list.length === 0 && (
          <div className="glass mt-6 rounded-[26px] p-10 text-center">
            <h3 className="font-bold">{t.home.empty}</h3>
            <p className="mt-1 text-sm text-muted">{t.home.emptyHint}</p>
          </div>
        )}
      </Container>
    </main>
  );
}
