import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Bracket, GroupTables, isPool, MatchCard } from "@/components/draw/DrawView";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { findBySlug } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { loadDraw } from "@/lib/draw/service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const r = await findBySlug((await params).slug);
  return r.kind === "found" ? { title: `${t.draw.title} · ${r.tournament.name}` } : {};
}

/** Public draw: group tables, matches, the bracket and the champion. */
export default async function PublicDrawPage({ params }: Props) {
  const t = await getT();
  const r = await findBySlug((await params).slug);
  if (r.kind === "moved") permanentRedirect(`/t/${r.slug}/draw`);
  if (r.kind === "missing" || r.tournament.status === "draft") notFound();
  const x = r.tournament;
  const d = await loadDraw(await getDb(), x.id);
  if (!d || !d.t.drawPublishedAt) notFound();
  const names = new Map(d.teams.map(x => [x.id, x.name]));
  const name = (id: string) => names.get(id) ?? "?";
  const matches = d.matches.map(m => ({ ...m, at: m.at ? m.at.toISOString() : null }));
  const pool = matches.filter(isPool);
  const ko = matches.filter(m => !isPool(m));

  return (
    <main>
      {!d.t.champion && <AutoRefresh />}
      <Container className="mt-4">
        <Link href={`/t/${x.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <h1 className="mt-3 text-3xl font-extrabold">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
        <p className="mt-1 text-sm text-muted">{t.draw.title}</p>
        {d.t.champion && (
          <p className="mt-5 flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white">
            <Icon name="trophy" className="size-6 text-neon" /><span><b className="block">{t.draw.champion}</b>{d.t.champion}</span>
          </p>
        )}
        {d.tables.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-xl font-bold">{d.options.format === "league" ? t.draw.league : t.draw.stages.group}</h2>
            <GroupTables t={t} tables={d.tables} groupNames={d.groupNames} name={name} />
          </section>
        )}
        {ko.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-bold">{t.draw.bracket}</h2>
            <Bracket t={t} matches={ko} name={name} groupNames={d.groupNames} />
          </section>
        )}
        {pool.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-bold">{t.draw.fixtures}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pool.map(m => <MatchCard key={m.id} t={t} m={m} name={name} groupNames={d.groupNames} />)}
            </div>
          </section>
        )}
      </Container>
    </main>
  );
}
