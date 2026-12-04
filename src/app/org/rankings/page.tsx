import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Panel } from "@/components/console/Kit";
import { Ltr } from "@/components/ui";
import { getT } from "@/i18n/server";
import { fill } from "@/i18n";
import { redirect } from "next/navigation";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { rankings } from "@/lib/data/rankings";
import { PERIODS, periodRange, type Period } from "@/lib/engine/rankings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.nav.rankings, robots: { index: false } };
}

/** The player ranking inside the console, with the same period tabs as the public page. */
export default async function OrgRankingsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const t = await getT();
  if (!(await currentOrganizer())) redirect("/login?next=/org/rankings");
  const db = await getDb();
  const asked = (await searchParams).p as Period | undefined;
  const period: Period = asked && PERIODS.includes(asked) ? asked : "month";
  const range = periodRange(period, new Date());
  const rows = await rankings(db, range.from, range.to);

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.nav.rankings} sub={t.con.rankingsSub}
        actions={<Link href="/rankings" target="_blank" className="btn btn-ghost btn-sm">{t.con.nav.site}</Link>} />
      <nav aria-label={t.con.nav.rankings} className="no-scrollbar flex w-fit max-w-full overflow-x-auto rounded-xl bg-ink/[.06] p-1">
        {PERIODS.map(p => (
          <Link key={p} href={p === "month" ? "/org/rankings" : `/org/rankings?p=${p}`} aria-current={p === period ? "page" : undefined}
            className="flex-none rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=page]:bg-neon aria-[current=page]:text-ink">{t.rank.periods[p]}</Link>
        ))}
      </nav>
      <Panel pad={false}>
        {rows.length === 0 ? <div className="p-5"><Empty text={t.rank.none} /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-ink/[.06]">
                  <th className="px-5 py-3 text-start font-semibold">#</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.rank.cols.player}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.rank.cols.played}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.rank.cols.wins}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.rank.cols.events}</th>
                  <th className="px-5 py-3 text-end font-semibold">{t.rank.cols.pts}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="border-b border-ink/[.06] last:border-0 hover:bg-ink/[.02]">
                    <td className="px-5 py-2.5 font-bold"><Ltr>{r.rank}</Ltr></td>
                    <td className="px-3 py-2.5">
                      <Link href={`/p/${r.id}`} className="flex min-w-0 items-center gap-2 font-semibold hover:text-blue">
                        <span className="truncate">{r.name}</span>
                        <span className="text-xs font-normal text-muted"><Ltr>{r.rating.toFixed(1)}</Ltr></span>
                        {r.titles > 0 && <span className="flex-none rounded-full bg-neon/50 px-2 py-0.5 text-[11px] font-bold">🏆 {r.titles === 1 ? t.rank.title1 : fill(t.rank.titles, { n: r.titles })}</span>}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5"><Ltr>{r.played}</Ltr></td>
                    <td className="px-3 py-2.5"><Ltr>{r.wins}</Ltr></td>
                    <td className="px-3 py-2.5"><Ltr>{r.events}</Ltr></td>
                    <td className="px-5 py-2.5 text-end font-extrabold"><Ltr>{r.points}</Ltr></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </main>
  );
}
