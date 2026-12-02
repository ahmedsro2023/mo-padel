import Link from "next/link";
import { FeaturedCard, TournamentCard } from "@/components/TournamentCard";
import { t } from "@/i18n";
import { listFeatured, listTournaments } from "@/lib/data/tournaments";
import type { TournamentStatus } from "@/lib/data/types";

const FILTERS = ["all", "open", "running", "closed"] as const;
type Filter = (typeof FILTERS)[number];

export default async function HomePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter: Filter = FILTERS.includes(status as Filter) ? (status as Filter) : "all";
  const [list, featured] = await Promise.all([
    listTournaments(filter === "all" ? undefined : (filter as TournamentStatus)),
    listFeatured(),
  ]);

  return (
    <main>
      <section className="mt-2">
        <h1 className="text-[28px] leading-tight font-extrabold">{t.home.title}</h1>
        <p className="mt-1 text-sm text-muted">{t.home.sub}</p>
      </section>

      {featured.length > 0 && (
        <section aria-label={t.home.featured} className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-1 pb-4">
          {featured.map(x => <FeaturedCard key={x.id} tournament={x} />)}
        </section>
      )}

      <nav aria-label="filter" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
        {FILTERS.map(f => (
          <Link key={f} href={f === "all" ? "/" : `/?status=${f}`} scroll={false}
            aria-current={filter === f ? "page" : undefined}
            className={`flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              filter === f ? "border-ink bg-ink text-white" : "border-ink/10 bg-white/65"}`}>
            {t.filter[f]}
          </Link>
        ))}
      </nav>

      <section className="mt-3.5 flex flex-col gap-3.5">
        {list.length > 0 ? list.map(x => <TournamentCard key={x.id} tournament={x} />) : (
          <div className="glass rounded-[22px] p-8 text-center">
            <h3 className="font-bold">{t.home.empty}</h3>
            <p className="mt-1 text-sm text-muted">{t.home.emptyHint}</p>
          </div>
        )}
      </section>
    </main>
  );
}
