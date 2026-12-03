import type { Metadata } from "next";
import Link from "next/link";
import { fmtDay } from "@/components/format";
import { MatchCard } from "@/components/matches/MatchCard";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { listMatches, type MatchTab } from "@/lib/data/matches";
import { TZ } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.matches.title, description: t.matches.sub };
}

const TABS: MatchTab[] = ["open", "mine", "past"];
const localDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ tab?: string; lvl?: string }> }) {
  const t = await getT();
  const sp = await searchParams;
  const me = await currentPlayer();
  const tab: MatchTab = TABS.includes(sp.tab as MatchTab) ? (sp.tab as MatchTab) : "open";
  const atMine = !!me && sp.lvl === "1";
  const list = await listMatches(tab, me?.id ?? null, atMine ? me!.rating : null);

  const today = localDay(new Date());
  const tomorrow = localDay(new Date(Date.now() + 86_400_000));
  const groups = new Map<string, typeof list>();
  for (const m of list) {
    const k = localDay(m.startsAt);
    groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  const dayLabel = (k: string, d: Date) => (k === today ? t.matches.today : k === tomorrow ? t.matches.tomorrow : fmtDay(d, t.locale));
  const href = (p: { tab?: MatchTab; lvl?: boolean }) => {
    const q = new URLSearchParams();
    const tb = p.tab ?? tab;
    if (tb !== "open") q.set("tab", tb);
    if (p.lvl ?? atMine) q.set("lvl", "1");
    const s = q.toString();
    return s ? `/matches?${s}` : "/matches";
  };
  const chip = (on: boolean) =>
    `flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white/70"}`;

  return (
    <main>
      <Container className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="text-3xl font-extrabold md:text-4xl">{t.matches.title}</h1>
            <p className="mt-1 text-muted">{t.matches.sub}</p>
          </div>
          <Link href={me ? "/matches/new" : "/login?next=/matches/new"} className="btn btn-neon"><Icon name="plus" /> {t.matches.create}</Link>
        </div>

        <nav aria-label="filter" className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-0.5">
          {TABS.filter(x => x !== "mine" || me).map(x => (
            <Link key={x} href={href({ tab: x })} scroll={false} aria-current={tab === x ? "page" : undefined} className={chip(tab === x)}>
              {x === "open" ? t.matches.tabOpen : x === "mine" ? t.matches.tabMine : t.matches.tabPast}
            </Link>
          ))}
          {me && (
            <Link href={href({ lvl: !atMine })} scroll={false} aria-pressed={atMine} className={chip(atMine)}>
              {t.matches.myLevel} <bdi dir="ltr">{me.rating.toFixed(1)}</bdi>
            </Link>
          )}
        </nav>

        {list.length === 0 ? (
          <div className="glass mt-6 rounded-[26px] p-10 text-center">
            <h2 className="text-lg font-bold">{tab === "open" ? t.matches.empty : t.matches.none}</h2>
            {tab === "open" && <p className="mt-1 text-sm text-muted">{t.matches.emptySub}</p>}
          </div>
        ) : [...groups.entries()].map(([k, ms]) => (
          <section key={k} className="mt-7">
            <h2 className="mb-3 text-lg font-bold">{dayLabel(k, ms[0]!.startsAt)} <span className="text-sm font-semibold text-muted">· <bdi dir="ltr">{ms.length}</bdi></span></h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ms.map(m => <MatchCard key={m.id} match={m} />)}
            </div>
          </section>
        ))}
      </Container>
    </main>
  );
}
