import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { logout } from "@/app/actions/auth";
import { dayOfMonth, fmtTime, shortMonth } from "@/components/format";
import { FormStrip, GameList, Panel, ProfileHero, RankPanel, StatTiles } from "@/components/profile/ProfileView";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { myStatus } from "@/lib/apply/service";
import { currentPlayer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { readTournament } from "@/lib/db/uow";
import { profileCard, profileRank, profileStats } from "@/lib/data/profile";
import { findById } from "@/lib/data/tournaments";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.site.navMine };
}

const named = (name: string, category: string | null) => (category ? `${name} · ${category}` : name);

export default async function MePage() {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/me");
  const db = await getDb();
  const rows = await db.select({ tid: schema.entries.tournamentId }).from(schema.entries)
    .where(and(eq(schema.entries.playerId, me.id), ne(schema.entries.status, "withdrawn"))).orderBy(desc(schema.entries.createdAt));
  const ids = [...new Set(rows.map(r => r.tid))];
  const [mine, statusList, card, stats, rank] = await Promise.all([
    Promise.all(ids.map(findById)).then(xs => xs.filter(x => x !== null)),
    Promise.all(ids.map(async id => [id, await readTournament(id, { players: [me.id] }, st => myStatus(st, me.id, id))] as const)),
    profileCard(me.id), profileStats(me.id), profileRank(me.id),
  ]);
  const statuses = new Map(statusList);
  const label = (id: string) => {
    const st = statuses.get(id);
    if (!st) return null;
    return st.entryStatus === "rejected" ? { text: t.my.isRejected, tone: "bad" }
      : st.team?.status === "in" ? { text: t.my.team, tone: "ok" }
      : st.team?.status === "waitlist" ? { text: t.my.onWaitlist, tone: "wait" }
      : st.entryStatus === "approved" ? { text: t.my.approved, tone: "ok" } : { text: t.my.pending, tone: "wait" };
  };

  // the soonest thing on the calendar: a tournament they're in, or an open match they hold a seat in
  const now = new Date();
  const nextTour = mine.filter(x => x.startsAt > now && statuses.get(x.id)?.entryStatus !== "rejected").sort((a, b) => +a.startsAt - +b.startsAt)[0];
  const nextOpen = stats.games.filter(g => g.kind === "open" && g.at > now).sort((a, b) => +a.at - +b.at)[0];
  const next = nextTour && (!nextOpen || nextTour.startsAt <= nextOpen.at)
    ? { title: named(nextTour.name, nextTour.category), at: nextTour.startsAt, where: nextTour.venue, href: `/t/${nextTour.slug}`, tag: label(nextTour.id)?.text }
    : nextOpen ? { title: nextOpen.title, at: nextOpen.at, where: t.profile.openMatch, href: nextOpen.href ?? "/matches", tag: undefined } : null;

  return (
    <main>
      <Container className="mt-6 flex flex-col gap-5">
        {card && (
          <ProfileHero t={t} p={card} actions={<>
            <Link href="/me/edit" className="btn btn-neon btn-sm"><Icon name="edit" className="size-4" /> {t.profile.edit}</Link>
            <Link href={`/p/${me.id}`} className="btn btn-sm bg-white/15 text-white hover:bg-white/25">{t.profile.publicLink}</Link>
            <form action={logout}><button className="btn btn-sm bg-[#061638]/40 text-white/85 hover:bg-[#061638]/60"><Icon name="logout" className="size-4" /> {t.auth.logout}</button></form>
          </>} />
        )}
        <StatTiles t={t} stats={stats} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="rounded-[24px] bg-neon p-5 text-ink md:p-6">
              <p className="font-display text-[13px] font-bold">{t.pro.nextUp}</p>
              {next ? (
                <Link href={next.href} className="mt-3 flex items-center gap-4">
                  <span className="grid w-16 flex-none place-items-center rounded-2xl bg-ink py-2 text-white">
                    <b className="num font-display text-2xl leading-none" dir="ltr">{dayOfMonth(next.at)}</b>
                    <span className="text-[12px]">{shortMonth(next.at, t.locale)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-lg">{next.title}</b>
                    <span className="text-sm text-ink/70"><bdi dir="ltr">{fmtTime(next.at, t.locale)}</bdi> · {next.where}</span>
                    {next.tag && <span className="mt-1.5 block w-fit rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">{next.tag}</span>}
                  </span>
                  <span className="arrow"><Icon name="chevron" className="size-5" /></span>
                </Link>
              ) : (
                <div className="mt-2">
                  <b className="block text-lg">{t.pro.nothingNext}</b>
                  <p className="text-sm text-ink/70">{t.pro.nothingNextSub}</p>
                </div>
              )}
            </section>

            <Panel title={t.profile.myTournaments} action={<Link href="/tournaments" className="text-[13px] font-semibold text-neon">{t.pro.find}</Link>}>
              {mine.length ? (
                <ul>
                  {mine.map(tour => {
                    const l = label(tour.id);
                    return (
                      <li key={tour.id} className="border-b border-white/[.07] last:border-0">
                        <Link href={`/t/${tour.slug}`} className="flex items-center gap-4 py-3 hover:opacity-85">
                          <span className="grid w-12 flex-none place-items-center rounded-xl bg-white/[.06] py-1.5">
                            <b className="num font-display text-lg leading-none" dir="ltr">{dayOfMonth(tour.startsAt)}</b>
                            <span className="text-[11px] text-white/60">{shortMonth(tour.startsAt, t.locale)}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <b className="block truncate text-[15px]">{named(tour.name, tour.category)}</b>
                            <span className="block truncate text-[13px] text-white/55">{tour.venue}</span>
                          </span>
                          {l && (
                            <span className={`flex-none rounded-full px-2.5 py-0.5 text-xs font-bold ${l.tone === "ok" ? "bg-neon text-ink" : l.tone === "bad" ? "bg-[#c42a43] text-white" : "bg-white/10 text-white/80"}`}>{l.text}</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="py-6 text-center">
                  <b className="block">{t.me.empty}</b>
                  <p className="mt-1 text-sm text-white/55">{t.me.emptyHint}</p>
                  <Link href="/tournaments" className="btn btn-neon btn-sm mt-4">{t.me.browse}</Link>
                </div>
              )}
            </Panel>

            <GameList t={t} games={stats.games} />
          </div>

          <aside className="flex min-w-0 flex-col gap-5">
            <RankPanel t={t} month={rank.month} all={rank.all} />
            <Panel><FormStrip t={t} games={stats.games} /></Panel>
            <Panel title={t.pro.quick}>
              <div className="flex flex-col gap-2">
                {([["/tournaments", t.pro.find, "trophy"], ["/matches", t.pro.open, "ball"], ["/rankings", t.pro.seeRankings, "chart"], ["/me/edit", t.profile.edit, "settings"]] as const).map(([href, text, icon]) => (
                  <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl bg-white/[.05] px-4 py-3 text-sm font-semibold hover:bg-white/10">
                    <Icon name={icon} className="size-5 text-neon" /> <span className="flex-1">{text}</span>
                    <Icon name="chevron" className="size-4 opacity-50 rtl:rotate-180" />
                  </Link>
                ))}
              </div>
            </Panel>
          </aside>
        </div>
      </Container>
    </main>
  );
}
