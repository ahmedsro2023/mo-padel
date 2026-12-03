import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { r1 } from "@/components/format";
import { TournamentCard } from "@/components/TournamentCard";
import { Container, Ltr, SectionHead } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { and, desc, eq, ne } from "drizzle-orm";
import { myStatus } from "@/lib/apply/service";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { readTournament } from "@/lib/db/uow";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";
import { levelGroup } from "@/lib/levels";
import { displayPhone } from "@/lib/region";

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
  const g = levelGroup(me.rating);

  return (
    <main>
      <Container className="mt-6 grid gap-6 md:grid-cols-[320px_1fr] md:items-start">
        <section className="glass rounded-[30px] p-6 md:sticky md:top-24">
          <div className="flex items-center gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-[#e3e9ff] text-lg font-bold text-deep">
              {me.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold">{me.name}</h1>
              <p className="text-sm text-muted"><Ltr>{displayPhone(me.phone)}</Ltr></p>
            </div>
          </div>
          <div className="mt-5 text-center">
            <div className="num bg-gradient-to-br from-blue via-[#5a7bff] to-[#8fbf00] bg-clip-text font-display text-6xl font-extrabold text-transparent" dir="ltr">{r1(me.rating)}</div>
            <b className="mt-1 block font-display">{t.levels[g]!.name}</b>
            <span className="text-[13px] text-muted">{fill(t.me.plays, { side: t.sides[me.side] })}</span>
          </div>
          <form action={logout} className="mt-6">
            <button className="btn btn-ghost btn-sm w-full">{t.auth.logout}</button>
          </form>
        </section>

        <section>
          <SectionHead title={t.site.navMine} />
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
