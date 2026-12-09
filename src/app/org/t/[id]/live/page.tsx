import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LiveControl } from "@/components/live/LiveControl";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { loadLive, syncSignedUp } from "@/lib/live/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.live.title, robots: { index: false } };
}

/** The organizer's phone on the day: check-in, rounds, scores, standings. */
export default async function LiveDayPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/t/${id}/live`);
  const x = await findById(id);
  if (!x) notFound();
  const db = await getDb();
  if (x.organizerId !== me.id && !(await isAdmin(db, me.id))) notFound();
  // the first visit brings in everyone already signed up
  const first = await loadLive(db, id);
  if (first && first.players.length === 0) await syncSignedUp(db, id);
  const live = first && first.players.length === 0 ? await loadLive(db, id) : first;
  if (!live) notFound();

  return (
    <main>
      <Container className="mt-4">
        <Link href={`/org/t/${x.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-extrabold">{t.live.title}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
          <Link href={`/t/${x.slug}/live`} className="btn btn-ghost btn-sm">{t.live.publicLink}</Link>
        </div>
        <LiveControl v={{
          tournamentId: x.id, config: live.config, configured: live.configured,
          players: live.players.map(p => ({ id: p.id, name: p.name, rating: p.rating, checkedIn: p.checkedIn, active: p.active })),
          round: live.round, planned: live.planned, schedule: live.matches.map(m => ({ id: m.id, round: m.round, court: m.court, a: m.a, b: m.b, scoreA: m.scoreA, scoreB: m.scoreB })), current: live.current, resting: live.resting.map(p => p.id), standings: live.standings,
        }} />
      </Container>
    </main>
  );
}
