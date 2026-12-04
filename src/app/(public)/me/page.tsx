import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { GameList, ProfileHero } from "@/components/profile/ProfileView";
import { profileCard, profileStats } from "@/lib/data/profile";
import { TournamentCard } from "@/components/TournamentCard";
import { Container, SectionHead } from "@/components/ui";
import { getT } from "@/i18n/server";
import { and, desc, eq, ne } from "drizzle-orm";
import { myStatus } from "@/lib/apply/service";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { readTournament } from "@/lib/db/uow";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.site.navMine };
}

export default async function MePage() {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/me");
  const db = await getDb();
  const rows = await db.select({ tid: schema.entries.tournamentId }).from(schema.entries)
    .where(and(eq(schema.entries.playerId, me.id), ne(schema.entries.status, "withdrawn"))).orderBy(desc(schema.entries.createdAt));
  const ids = [...new Set(rows.map(r => r.tid))];
  const mine = (await Promise.all(ids.map(findById))).filter(x => x !== null);
  const statuses = new Map(await Promise.all(ids.map(async id =>
    [id, await readTournament(id, { players: [me.id] }, st => myStatus(st, me.id, id))] as const)));

  const [card, stats] = await Promise.all([profileCard(me.id), profileStats(me.id)]);

  return (
    <main>
      <Container className="mt-6 flex flex-col gap-6">
        {card && (
          <ProfileHero t={t} p={card} stats={stats} actions={<>
            <Link href="/me/edit" className="btn btn-neon btn-sm">{t.profile.edit}</Link>
            <Link href={`/p/${me.id}`} className="btn btn-sm bg-white/15 text-white">{t.profile.publicLink}</Link>
            <form action={logout}><button className="btn btn-sm bg-white/10 text-white/80">{t.auth.logout}</button></form>
          </>} />
        )}
        <GameList t={t} games={stats.games} />

        <section>
          <SectionHead title={t.profile.myTournaments} />
          {mine.length ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {mine.map(x => {
                const st = statuses.get(x.id);
                return (
                  <div key={x.id} className="relative">
                    <TournamentCard tournament={x} />
                    {st && (
                      <span className="pointer-events-none absolute end-3 bottom-[118px] rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">
                        {st.entryStatus === "rejected" ? t.my.isRejected : st.team?.status === "in" ? t.my.team
                          : st.team?.status === "waitlist" ? t.my.onWaitlist : st.entryStatus === "approved" ? t.my.approved : t.my.pending}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass rounded-[26px] p-10 text-center">
              <h3 className="font-bold">{t.me.empty}</h3>
              <p className="mt-1 text-sm text-muted">{t.me.emptyHint}</p>
              <Link href="/tournaments" className="btn btn-ink btn-sm mt-4">{t.me.browse}</Link>
            </div>
          )}
        </section>
      </Container>
    </main>
  );
}
