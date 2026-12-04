import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DrawControl } from "@/components/draw/DrawControl";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { findById, pendingCounts } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { loadDraw } from "@/lib/draw/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.draw.title, robots: { index: false } };
}

/** The organizer's draw: seeds, settings, groups, bracket and results. */
export default async function OrgDrawPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/t/${id}/draw`);
  const x = await findById(id);
  if (!x) notFound();
  const db = await getDb();
  if (x.organizerId !== me.id && !(await isAdmin(db, me.id))) notFound();
  const [d, pending] = await Promise.all([loadDraw(db, id), pendingCounts([id])]);
  if (!d) notFound();
  const final = d.t.champion;

  return (
    <main>
      <Container className="mt-4">
        <Link href={`/org/t/${x.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-extrabold">{t.draw.title}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
          {d.t.drawPublishedAt && <Link href={`/t/${x.slug}/draw`} className="btn btn-ghost btn-sm">{t.live.publicLink}</Link>}
        </div>
        {final && (
          <p className="mb-5 flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white">
            <Icon name="trophy" className="size-6 text-neon" /><span><b className="block">{t.draw.champion}</b>{final}</span>
          </p>
        )}
        <DrawControl d={{
          tournamentId: x.id, matchFormat: d.t.matchFormat, teams: d.teams.map(({ id, name, rating }) => ({ id, name, rating })),
          options: d.options, courts: d.t.courts, groupNames: d.groupNames, tables: d.tables,
          published: !!d.t.drawPublishedAt, started: d.started,
          signupOpen: d.t.status === "open", offlineTeams: d.t.offlineTeams, pending: pending.get(id) ?? 0,
          matches: d.matches.map(m => ({ ...m, at: m.at ? m.at.toISOString() : null })),
        }} />
      </Container>
    </main>
  );
}
