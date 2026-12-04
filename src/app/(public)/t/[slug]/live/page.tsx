import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { byPoints, CourtCard, StandingsTable } from "@/components/live/Board";
import { Container, Icon } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { findBySlug } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { loadLive } from "@/lib/live/service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const r = await findBySlug((await params).slug);
  return r.kind === "found" ? { title: `${t.live.publicLink} · ${r.tournament.name}`, robots: { index: false } } : {};
}

/** Public court screen: today's round, who's resting, standings. Good on a TV at the club too. */
export default async function PublicLivePage({ params }: Props) {
  const t = await getT();
  const r = await findBySlug((await params).slug);
  if (r.kind === "moved") permanentRedirect(`/t/${r.slug}/live`);
  if (r.kind === "missing" || r.tournament.status === "draft") notFound();
  const x = r.tournament;
  const live = await loadLive(await getDb(), x.id);
  if (!live) notFound();
  const name = new Map(live.players.map(p => [p.id, p.name]));
  const names = (ids: [string, string]) => ids.map(i => name.get(i) ?? "?") as [string, string];

  return (
    <main>
      <AutoRefresh />
      <Container className="mt-4">
        <Link href={`/t/${x.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <h1 className="mt-3 text-3xl font-extrabold">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
        <p className="mt-1 text-sm text-muted">{t.live.formats[live.config.format]} · {t.live.updated}</p>

        <section className="mt-6">
          <h2 className="mb-3 text-xl font-bold">{live.round ? fill(t.live.round, { n: live.round }) : t.live.title}</h2>
          {live.round === 0 ? <p className="glass rounded-[24px] p-6 text-center text-muted">{t.live.noStandings}</p> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {live.current.map(m => (
                <CourtCard key={m.id} t={t} court={live.config.courts[m.court] ?? String(m.court + 1)} a={names(m.a)} b={names(m.b)} scoreA={m.scoreA} scoreB={m.scoreB} />
              ))}
            </div>
          )}
          {live.resting.length > 0 && (
            <p className="mt-3 rounded-2xl bg-ink/5 px-4 py-3 text-sm"><b>{t.live.resting}:</b> {live.resting.map(p => p.name).join(" · ")}</p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-xl font-bold">{t.live.standings}</h2>
          <StandingsTable t={t} rows={live.standings} byPoints={byPoints(live.config.format)} />
        </section>
      </Container>
    </main>
  );
}
