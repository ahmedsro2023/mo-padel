import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { GroupTables, isPool, MatchCard } from "@/components/draw/DrawView";
import { WorldBracket } from "@/components/draw/WorldBracket";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { findBySlug } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { loadDraw } from "@/lib/draw/service";
import { podium } from "@/lib/engine/rankings";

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
  const pd = podium(d.groups, d.matches);
  const places = pd.first ? [[t.report.first, name(pd.first)], ...(pd.second ? [[t.report.second, name(pd.second)]] : []), ...pd.third.map(x => [t.report.third, name(x)])] : [];

  return (
    <main>
      {!d.t.champion && <AutoRefresh />}
      <Container className="mt-4">
        <Link href={`/t/${x.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <h1 className="mt-3 text-3xl font-extrabold">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
        <p className="mt-1 text-sm text-muted">{t.draw.title}</p>
        {places.length > 0 && (
          <section className="mt-5">
            <h2 className="mb-3 text-xl font-bold">{t.report.podium}</h2>
            <ol className="grid gap-2 sm:grid-cols-3">
              {places.map(([label, n], i) => (
                <li key={i} className={`flex items-center gap-3 rounded-[20px] p-4 ${i === 0 ? "bg-ink text-white" : "glass"}`}>
                  <Icon name="trophy" className={`size-6 flex-none ${i === 0 ? "text-neon" : "text-muted"}`} />
                  <span><b className={`block text-xs ${i === 0 ? "text-neon" : "text-muted"}`}>{label}</b>{n}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {d.tables.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-xl font-bold">{d.options.format === "league" ? t.draw.league : t.draw.stages.group}</h2>
            <GroupTables t={t} tables={d.tables} groupNames={d.groupNames} name={name} qualify={d.options.format === "league" ? (d.options.playoff ? 4 : 0) : d.options.qualify} />
          </section>
        )}
        {ko.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-bold">{t.draw.bracket}</h2>
            <WorldBracket t={t} matches={ko} name={name} groupNames={d.groupNames} />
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
