import type { Metadata } from "next";
import Link from "next/link";
import { Container, Icon, Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { rankings } from "@/lib/data/rankings";
import { getDb } from "@/lib/db/client";
import { PERIODS, periodRange, type Period } from "@/lib/engine/rankings";
import { intlLocale, TZ } from "@/lib/region";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.rank.title, description: t.rank.sub };
}

/** Weekly, monthly and all-time rankings from entered results, with the player of the month. */
export default async function RankingsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const t = await getT();
  const asked = (await searchParams).p as Period | undefined;
  const period: Period = asked && PERIODS.includes(asked) ? asked : "month";
  const now = new Date();
  const db = await getDb();
  const range = periodRange(period, now);
  const last = periodRange("lastMonth", now);
  const [rows, lastMonth] = await Promise.all([rankings(db, range.from, range.to), rankings(db, last.from, last.to, 1)]);
  const pom = lastMonth[0];
  const monthName = new Intl.DateTimeFormat(intlLocale(t.locale), { month: "long", year: "numeric", timeZone: TZ }).format(last.from!);

  return (
    <main>
      <Container className="mt-6">
        <h1 className="text-3xl font-extrabold md:text-4xl">{t.rank.title}</h1>
        <p className="mt-1 text-muted">{t.rank.sub}</p>

        {pom && (
          <Link href={`/p/${pom.id}`} className="mt-5 flex items-center gap-4 rounded-[26px] bg-ink p-4 text-white">
            {pom.photoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={pom.photoUrl} alt="" className="size-16 rounded-full object-cover" />
              : <span className="grid size-16 place-items-center rounded-full bg-neon text-2xl font-extrabold text-ink">{pom.name.slice(0, 1)}</span>}
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold tracking-wide text-neon uppercase">{t.rank.pom}</span>
              <b className="block truncate text-xl">{pom.name}</b>
              <span className="text-sm text-white/70">{fill(t.rank.pomSub, { month: monthName })} · <Ltr>{pom.points}</Ltr> {t.rank.cols.pts}</span>
            </span>
            <Icon name="trophy" className="size-8 text-neon" />
          </Link>
        )}

        <nav aria-label={t.rank.title} className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
          {PERIODS.map(p => (
            <Link key={p} href={p === "month" ? "/rankings" : `/rankings?p=${p}`} aria-current={p === period ? "page" : undefined}
              className="flex-none rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-white">
              {t.rank.periods[p]}
            </Link>
          ))}
        </nav>

        {rows.length === 0 ? <p className="glass mt-4 rounded-[24px] p-6 text-center text-muted">{t.rank.none}</p> : (
          <div className="glass mt-4 overflow-x-auto rounded-[24px]">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-ink/10">
                  <th className="px-3 py-2.5 text-start">#</th><th className="py-2.5 text-start">{t.rank.cols.player}</th>
                  <th className="px-2 py-2.5">{t.rank.cols.played}</th><th className="px-2 py-2.5">{t.rank.cols.wins}</th>
                  <th className="hidden px-2 py-2.5 sm:table-cell">{t.rank.cols.events}</th><th className="px-3 py-2.5">{t.rank.cols.pts}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="border-b border-ink/5 last:border-0">
                    <td className="px-3 py-2.5 font-bold"><Ltr>{r.rank}</Ltr></td>
                    <td className="py-2.5">
                      <Link href={`/p/${r.id}`} className="flex min-w-0 items-center gap-2 font-semibold">
                        <span className="truncate">{r.name}</span>
                        <span className="text-xs font-normal text-muted"><Ltr>{r.rating.toFixed(1)}</Ltr></span>
                        {r.titles > 0 && <span className="flex-none rounded-full bg-neon/50 px-2 py-0.5 text-[11px] font-bold">🏆 {r.titles === 1 ? t.rank.title1 : fill(t.rank.titles, { n: r.titles })}</span>}
                      </Link>
                    </td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{r.played}</Ltr></td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{r.wins}</Ltr></td>
                    <td className="hidden px-2 py-2.5 text-center sm:table-cell"><Ltr>{r.events}</Ltr></td>
                    <td className="px-3 py-2.5 text-center font-extrabold"><Ltr>{r.points}</Ltr></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <section className="mt-6 rounded-[24px] bg-ink/5 p-5 text-sm">
          <h2 className="font-bold">{t.rank.rulesTitle}</h2>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-muted">{t.rank.rules.map(r => <li key={r}>{r}</li>)}</ul>
        </section>
      </Container>
    </main>
  );
}
