import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { fmtDay, fmtTime } from "@/components/format";
import { ShareActions } from "@/components/ShareActions";
import { filled, spotsText } from "@/components/spots";
import { StatusPill } from "@/components/StatusPill";
import { CapacityBar, Container, Icon, Ltr, type IconName } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { dashboardData, STAGES, stageOf, type Attention, type Stage } from "@/lib/data/dashboard";
import { listByOrganizer } from "@/lib/data/tournaments";
import { placesLeft } from "@/lib/data/types";
import { getDb } from "@/lib/db/client";
import { shareText, tournamentUrl } from "@/lib/links/share";
import { TZ } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.org.dashTitle };
}

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** "in 2h 10m" today, "tomorrow 7:00 pm", or the date. */
function whenText(t: Dict, at: Date, now: Date, live: boolean) {
  if (live) return t.dash.liveNow;
  const mins = Math.round((at.getTime() - now.getTime()) / 60_000);
  if (dayKey(at) === dayKey(now)) {
    const h = Math.floor(mins / 60), m = mins % 60;
    return fill(t.dash.todayIn, { time: h ? fill(t.dash.hm, { h, m }) : fill(t.dash.m, { m }) });
  }
  if (dayKey(at) === dayKey(new Date(now.getTime() + 86_400_000))) return fill(t.dash.tomorrowAt, { time: fmtTime(at, t.locale) });
  return `${fmtDay(at, t.locale)} · ${fmtTime(at, t.locale)}`;
}

const ATTN: Record<Attention["kind"], { icon: IconName; href: (id: string) => string }> = {
  pending: { icon: "inbox", href: id => `/org/t/${id}` },
  results: { icon: "trophy", href: id => `/org/t/${id}/draw` },
  closing: { icon: "calendar", href: id => `/org/t/${id}` },
  draft: { icon: "rules", href: id => `/org/t/${id}/edit` },
};

export default async function OrgDashboard({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org");
  const db = await getDb();
  const now = new Date();
  const [admin, mine] = await Promise.all([isAdmin(db, org.player.id), listByOrganizer(org.player.id)]);
  const d = await dashboardData(db, admin ? null : org.player.id, mine, now);
  const byStage = new Map<Stage, typeof mine>(STAGES.map(st => [st, []]));
  for (const x of mine) byStage.get(stageOf(x, now))!.push(x);
  byStage.get("upcoming")!.sort((a, b) => +a.startsAt - +b.startsAt);
  byStage.get("live")!.sort((a, b) => +a.startsAt - +b.startsAt);
  byStage.get("past")!.sort((a, b) => +b.startsAt - +a.startsAt);
  const asked = (await searchParams).tab as Stage | undefined;
  const tab: Stage = asked && STAGES.includes(asked) ? asked : byStage.get("live")!.length ? "live" : "upcoming";
  const list = byStage.get(tab)!;
  const n = d.next;

  return (
    <main>
      <Container className="mt-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue">{org.organizer.club}</p>
            <h1 className="text-3xl font-extrabold">{t.org.dashTitle}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/org/new" className="btn btn-neon"><Icon name="plus" /> {t.dash.newEvent}</Link>
            <Link href="/org/reports" className="btn btn-ghost">{t.report.portfolio}</Link>
            {admin && <Link href="/org/admin" className="btn btn-ink">{t.admin.link}</Link>}
            <Link href="/org/settings" className="btn btn-ghost" aria-label={t.dash.settings}><Icon name="user" /> <span className="hidden sm:inline">{t.dash.settings}</span></Link>
          </div>
        </div>

        {n ? (
          <section aria-label={t.dash.next} className="grid gap-4 rounded-[26px] bg-ink p-5 text-white md:grid-cols-[1fr_auto] md:items-center">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon">
                {d.nextLive && <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-neon opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-neon" /></span>}
                {whenText(t, n.startsAt, now, d.nextLive)}
              </p>
              <h2 className="mt-1 truncate text-2xl font-extrabold">{n.name}{n.category && <span className="text-white/60"> · {n.category}</span>}</h2>
              <p className="mt-1 text-sm text-white/70">
                {n.venue} · {spotsText(t, n)}
                {d.checkIn && <> · {fill(t.dash.checkedIn, { n: d.checkIn.came, total: d.checkIn.total })}</>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/org/t/${n.id}`} className="btn btn-sm border border-white/30 bg-white/10 text-white">{t.org.manage}</Link>
              {n.playType === "social"
                ? <Link href={`/org/t/${n.id}/live`} className="btn btn-neon btn-sm"><Icon name="ball" /> {t.live.open}</Link>
                : <Link href={`/org/t/${n.id}/draw`} className="btn btn-neon btn-sm"><Icon name="trophy" /> {t.draw.open}</Link>}
            </div>
          </section>
        ) : (
          <section className="glass rounded-[26px] p-8 text-center">
            <h2 className="text-xl font-bold">{t.dash.noNext}</h2>
            <p className="mt-1 text-muted">{t.dash.noNextSub}</p>
            <Link href="/org/new" className="btn btn-neon mt-4">{t.dash.newEvent}</Link>
          </section>
        )}

        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <section className="glass rounded-[26px] p-5">
            <h2 className="flex items-center gap-2 font-bold">
              {t.dash.attention}
              {d.attention.length > 0 && <span className="num rounded-full bg-neon px-2 text-xs" dir="ltr">{d.attention.length}</span>}
            </h2>
            {d.attention.length === 0 ? <p className="mt-3 text-sm text-muted">{t.dash.allClear}</p> : (
              <ul className="mt-2">
                {d.attention.slice(0, 8).map(a => (
                  <li key={`${a.kind}-${a.id}`} className="flex items-center gap-3 border-b border-ink/10 py-2.5 last:border-0">
                    <Icon name={ATTN[a.kind].icon} className="size-5 flex-none text-muted" />
                    <span className="min-w-0 flex-1 text-sm">
                      <b className="block font-semibold">
                        {a.kind === "pending" ? fill(t.dash.pendingN, { n: a.n })
                          : a.kind === "results" ? fill(t.dash.resultsN, { n: a.n })
                          : a.kind === "closing" ? fill(t.dash.closing, { time: whenText(t, a.at, now, false) })
                          : t.dash.draft}
                      </b>
                      <span className="block truncate text-muted">{a.name}</span>
                    </span>
                    <Link href={ATTN[a.kind].href(a.id)} className="btn btn-ghost btn-sm flex-none">{t.dash.act[a.kind]}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label={t.dash.month} className="grid grid-cols-2 content-start gap-3">
            {([[t.dash.mPlayers, d.month.players], [t.dash.mReturning, d.month.returning == null ? "—" : `${d.month.returning}%`], [t.dash.mMatches, d.month.matches], [t.dash.mEvents, d.month.events]] as const).map(([l, v]) => (
              <div key={l} className="glass rounded-[22px] p-4">
                <p className="text-xs font-bold text-muted">{l}</p>
                <p className="mt-1 font-display text-3xl font-extrabold"><Ltr>{v}</Ltr></p>
              </div>
            ))}
            {d.pom && (
              <Link href={`/p/${d.pom.id}`} className="glass col-span-2 flex items-center gap-3 rounded-[22px] p-4">
                <Icon name="trophy" className="size-6 flex-none text-blue" />
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-muted">{t.rank.pom}</span><b className="block truncate">{d.pom.name}</b></span>
                <span className="text-sm font-bold"><Ltr>{d.pom.points}</Ltr> {t.rank.cols.pts}</span>
              </Link>
            )}
            <p className="col-span-2 text-xs text-muted">{t.dash.monthNote} <Link href="/org/reports" className="font-semibold text-blue underline">{t.report.portfolio}</Link></p>
          </section>
        </div>

        <section className="glass rounded-[26px] p-5">
          <nav aria-label={t.dash.events} className="no-scrollbar flex gap-2 overflow-x-auto">
            {STAGES.map(st => (
              <Link key={st} href={`/org?tab=${st}`} aria-current={st === tab ? "page" : undefined}
                className="flex-none rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-white">
                {t.dash.tabs[st]} <span className="num opacity-70" dir="ltr">{byStage.get(st)!.length}</span>
              </Link>
            ))}
          </nav>
          {list.length === 0 ? <p className="mt-4 text-sm text-muted">{t.dash.emptyTab[tab]}</p> : (
            <ul className="mt-3">
              {list.map(x => {
                const pend = d.pending.get(x.id) ?? 0;
                const f = filled(x);
                return (
                  <li key={x.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-ink/10 py-3 last:border-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto_auto]">
                    <div className="min-w-0">
                      <Link href={`/org/t/${x.id}`} className="block truncate font-bold">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</Link>
                      <p className="truncate text-[13px] text-muted">{fmtDay(x.startsAt, t.locale)} · {fmtTime(x.startsAt, t.locale)} · {x.venue}</p>
                    </div>
                    <div className="order-last col-span-2 md:order-none md:col-span-1">
                      <CapacityBar value={f.n} max={f.c} />
                      <p className="mt-1 text-xs text-muted">{spotsText(t, x)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {pend > 0 ? <span className="num rounded-full bg-neon px-2.5 py-0.5 text-xs font-bold" dir="ltr">{fill(t.dash.pendingShort, { n: pend })}</span>
                        : <StatusPill status={x.status} full={placesLeft(x) === 0} />}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link href={`/org/t/${x.id}`} className="btn btn-ink btn-sm">{t.org.manage}</Link>
                      {x.status !== "draft" && <ShareActions url={tournamentUrl(x.slug)} text={shareText(x, t.locale)} copyOnly />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </Container>
    </main>
  );
}
