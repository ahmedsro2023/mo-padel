import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Empty, Kpi, PageHead, Panel, ScopeSwitch, Split } from "@/components/console/Kit";
import { fmtDay, fmtTime } from "@/components/format";
import { filled, spotsText } from "@/components/spots";
import { StatusPill } from "@/components/StatusPill";
import { CapacityBar, Icon, Ltr, type IconName } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import { getT } from "@/i18n/server";
import { consoleContext } from "@/lib/console/context";
import { activity, overview } from "@/lib/data/console";
import { whenText } from "@/components/console/when";
import { dashboardData, stageOf, type Attention } from "@/lib/data/dashboard";
import { intlLocale, TZ } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.nav.overview, robots: { index: false } };
}

const ATTN: Record<Attention["kind"], { icon: IconName; href: (id: string) => string }> = {
  pending: { icon: "inbox", href: id => `/org/t/${id}` },
  results: { icon: "trophy", href: id => `/org/t/${id}/draw` },
  closing: { icon: "calendar", href: id => `/org/t/${id}` },
  draft: { icon: "rules", href: id => `/org/t/${id}/edit` },
};

function greeting(t: Dict, now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(now));
  return h < 12 ? t.con.morning : h < 18 ? t.con.afternoon : t.con.evening;
}

export default async function ConsoleOverview({ searchParams }: { searchParams: Promise<{ ex?: string }> }) {
  const t = await getT();
  const { ex } = await searchParams;
  const { org, db, admin, tours, examples, hasExamples } = await consoleContext("/org", ex);
  const now = new Date();
  const [o, d, a] = await Promise.all([overview(db, tours, now), dashboardData(db, tours, now), activity(db, tours, now)]);
  const fmtName = (k: string) => (t.live.formats as Record<string, string>)[k] ?? (t.format as Record<string, string>)[k] ?? k;
  const maxFmt = Math.max(1, ...a.formats.map(f => f.n));
  const k = o.kpi;
  const delta = k.signups - k.signupsLast;
  const n = d.next;
  const upcoming = tours.filter(x => ["upcoming", "live"].includes(stageOf(x, now))).sort((a, b) => +a.startsAt - +b.startsAt).slice(0, 6);
  const wk = new Intl.DateTimeFormat(intlLocale(t.locale), { day: "numeric", month: "short", timeZone: TZ });
  const dt = new Intl.DateTimeFormat(intlLocale(t.locale), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: TZ });

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead
        title={fill(t.con.hello, { greet: greeting(t, now), name: org.player.name.split(" ")[0] ?? "" })}
        sub={<>{new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(now)} · {admin ? t.con.scopeAll : org.organizer.club}</>}
        actions={hasExamples ? <ScopeSwitch examples={examples} path="/org" real={t.con.real} withEx={t.con.withExamples} /> : undefined}
      />
      {examples && <p className="rounded-xl bg-warn-bg px-4 py-2.5 text-sm font-semibold text-warn">{t.con.examplesNote}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={t.con.kpi.players} value={k.players} icon="users" href="/org/players" note={fill(t.con.kpi.newThisMonth, { n: k.newPlayers })} trend={k.newPlayers ? "up" : null} />
        <Kpi label={t.con.kpi.signups} value={k.signups} icon="pulse"
          note={delta === 0 ? t.con.kpi.same : fill(delta > 0 ? t.con.kpi.more : t.con.kpi.less, { n: Math.abs(delta) })} trend={delta > 0 ? "up" : delta < 0 ? "down" : null} />
        <Kpi label={t.con.kpi.pending} value={k.pending} icon="inbox" href="/org/requests" note={k.pending ? t.con.kpi.review : t.con.kpi.clear} />
        <Kpi label={t.con.kpi.active} value={k.active} icon="calendar" href="/org/events" note={fill(t.con.kpi.ofTotal, { n: k.events })} />
        <Kpi label={t.con.kpi.fill} value={k.fill == null ? "—" : `${Math.round(k.fill * 100)}%`} icon="grid" note={t.con.kpi.fillNote} />
        <Kpi label={t.con.kpi.matches} value={k.matches} icon="ball" href="/org/reports" note={t.con.kpi.thisMonth} />
      </div>

      {n && (
        <section className="grid gap-4 rounded-2xl bg-ink p-5 text-white md:grid-cols-[1fr_auto] md:items-center">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-neon">
              {d.nextLive && <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-neon opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-neon" /></span>}
              {d.nextLive ? t.dash.liveNow : t.dash.next} · {whenText(t, n.startsAt, now, d.nextLive)}
            </p>
            <h2 className="mt-1 truncate text-2xl font-extrabold">{n.name}{n.category && <span className="text-white/60"> · {n.category}</span>}</h2>
            <p className="mt-1 text-sm text-white/70">{n.venue} · {spotsText(t, n)}{d.checkIn && <> · {fill(t.dash.checkedIn, { n: d.checkIn.came, total: d.checkIn.total })}</>}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/org/t/${n.id}`} className="btn btn-sm border border-white/30 bg-white/10 text-white">{t.org.manage}</Link>
            {n.playType === "social"
              ? <Link href={`/org/t/${n.id}/live`} className="btn btn-neon btn-sm"><Icon name="ball" /> {t.live.open}</Link>
              : <Link href={`/org/t/${n.id}/draw`} className="btn btn-neon btn-sm"><Icon name="trophy" /> {t.draw.open}</Link>}
          </div>
        </section>
      )}

      <section aria-label={t.con.act.title} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Kpi label={t.con.act.events} value={a.events} icon="calendar" href="/org/events" note={fill(t.con.act.completed, { n: a.completed })} />
          <Kpi label={t.con.act.players} value={a.players} icon="users" href="/org/players" note={t.con.act.playersNote} />
          <Kpi label={t.con.act.played} value={a.played} icon="ball" note={fill(t.con.act.scheduled, { n: a.scheduled })} />
          <Kpi label={t.con.act.perPlayer} value={a.perPlayer} icon="pulse" note={t.con.act.acrossAll} />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title={t.con.act.top} pad={false}>
            {a.top.length === 0 ? <div className="p-5"><Empty text={t.con.act.none} /></div> : (
              <ol>
                {a.top.map((p, i) => (
                  <li key={p.key} className="flex items-center gap-3 border-b border-ink/[.06] px-5 py-3 last:border-0">
                    <span className="num w-5 text-center text-sm text-muted" dir="ltr">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      {p.id ? <Link href={`/p/${p.id}`} className="block truncate font-semibold">{p.name}</Link> : <b className="block truncate font-semibold">{p.name}</b>}
                      <span className="text-xs text-muted"><Ltr>{p.rating.toFixed(1)}</Ltr> · {fill(t.con.act.matchesN, { n: p.played })}</span>
                    </span>
                    <span className="num rounded-md bg-neon px-2 py-0.5 text-xs font-bold text-ink">{fill(t.con.act.winsN, { n: p.wins })}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title={t.con.act.formats}>
            {a.formats.length === 0 ? <Empty text={t.con.noEvents} /> : (
              <ul className="flex flex-col gap-3.5">
                {a.formats.map(f => (
                  <li key={f.key}>
                    <div className="flex items-center justify-between text-sm"><span className="font-semibold">{fmtName(f.key)}</span><b className="num" dir="ltr">{f.n}</b></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/[.06]"><div className="h-full rounded-full bg-neon" style={{ width: `${(f.n / maxFmt) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={t.con.signupsChart} action={<span className="text-xs text-muted">{t.con.last12}</span>}>
          <Bars label={t.con.signupsChart} data={o.weeks.map(w => ({ key: w.start.toISOString(), label: wk.format(w.start), n: w.n }))} />
        </Panel>
        <Panel title={<span className="flex items-center gap-2">{t.dash.attention}{d.attention.length > 0 && <span className="num rounded-full bg-neon px-2 text-xs" dir="ltr">{d.attention.length}</span>}</span>} pad={false}>
          {d.attention.length === 0 ? <div className="p-5"><Empty text={t.dash.allClear} /></div> : (
            <ul>
              {d.attention.slice(0, 6).map(a => (
                <li key={`${a.kind}-${a.id}`} className="flex items-center gap-3 border-b border-ink/[.06] px-5 py-3 last:border-0">
                  <span className="grid size-9 flex-none place-items-center rounded-lg bg-ink/[.05]"><Icon name={ATTN[a.kind].icon} className="size-[18px]" /></span>
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="block font-semibold">
                      {a.kind === "pending" ? fill(t.dash.pendingN, { n: a.n }) : a.kind === "results" ? fill(t.dash.resultsN, { n: a.n })
                        : a.kind === "closing" ? fill(t.dash.closing, { time: whenText(t, a.at, now, false) }) : t.dash.draft}
                    </b>
                    <span className="block truncate text-muted">{a.name}</span>
                  </span>
                  <Link href={ATTN[a.kind].href(a.id)} className="btn btn-ghost btn-sm flex-none">{t.dash.act[a.kind]}</Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title={t.con.mix}>
          <Split parts={[
            { label: t.play.social, n: o.mix.social, color: "bg-neon" },
            { label: t.play.competition, n: o.mix.competition, color: "bg-blue" },
            { label: t.format.league, n: o.mix.league, color: "bg-deep" },
          ]} />
          <div className="mt-5 grid grid-cols-4 gap-2 border-t border-ink/[.06] pt-4 text-center">
            {(["upcoming", "live", "drafts", "past"] as const).map(st => (
              <Link key={st} href={`/org/events?tab=${st}`} className="rounded-lg py-1.5 hover:bg-ink/[.04]">
                <b className="num block font-display text-xl" dir="ltr">{o.status[st]}</b>
                <span className="text-xs text-muted">{t.dash.tabs[st]}</span>
              </Link>
            ))}
          </div>
        </Panel>
        <Panel title={t.con.levels}>
          {o.kpi.players === 0 ? <Empty text={t.con.noPlayers} /> : (
            <Bars label={t.con.levels} data={o.levels.map(l => ({ key: String(l.from), label: l.from.toFixed(1), n: l.n }))} />
          )}
        </Panel>
        <Panel title={t.rank.pom} action={<Link href="/rankings" className="text-xs font-semibold text-blue">{t.con.nav.rankings}</Link>}>
          {d.pom ? (
            <Link href={`/p/${d.pom.id}`} className="flex items-center gap-4">
              <span className="grid size-16 flex-none place-items-center rounded-2xl bg-blue font-display text-2xl font-extrabold text-white">{d.pom.name.slice(0, 1)}</span>
              <span className="min-w-0">
                <b className="block truncate text-lg">{d.pom.name}</b>
                <span className="text-sm text-muted"><Ltr>{d.pom.points}</Ltr> {t.rank.cols.pts} · <Ltr>{d.pom.wins}</Ltr> {t.rank.cols.wins} · <Ltr>{d.pom.played}</Ltr> {t.rank.cols.played}</span>
              </span>
            </Link>
          ) : <Empty text={t.con.noPom} />}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={t.con.upcoming} action={<Link href="/org/events" className="text-xs font-semibold text-blue">{t.con.seeAll}</Link>} pad={false}>
          {upcoming.length === 0 ? <div className="p-5"><Empty text={t.dash.emptyTab.upcoming} action={<Link href="/org/new" className="btn btn-neon btn-sm">{t.dash.newEvent}</Link>} /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-ink/[.06]">
                    <th className="px-5 py-2.5 text-start font-semibold">{t.con.col.event}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t.con.col.when}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t.con.col.fill}</th>
                    <th className="px-5 py-2.5 text-start font-semibold">{t.con.col.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map(x => {
                    const f = filled(x);
                    return (
                      <tr key={x.id} className="border-b border-ink/[.06] last:border-0 hover:bg-ink/[.02]">
                        <td className="max-w-[16rem] px-5 py-3"><Link href={`/org/t/${x.id}`} className="block truncate font-semibold">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</Link><span className="block truncate text-xs text-muted">{x.venue}</span></td>
                        <td className="px-3 py-3 whitespace-nowrap">{fmtDay(x.startsAt, t.locale)}<span className="block text-xs text-muted">{fmtTime(x.startsAt, t.locale)}</span></td>
                        <td className="w-40 px-3 py-3"><CapacityBar value={f.n} max={f.c} /><span className="num mt-1 block text-xs text-muted" dir="ltr">{f.n}/{f.c}</span></td>
                        <td className="px-5 py-3"><StatusPill status={x.status} full={f.n >= f.c} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title={t.con.latest} action={<Link href="/org/requests" className="text-xs font-semibold text-blue">{t.con.nav.requests}</Link>} pad={false}>
          {o.latest.length === 0 ? <div className="p-5"><Empty text={t.con.noSignups} /></div> : (
            <ul>
              {o.latest.map(e => (
                <li key={e.id} className="flex items-center gap-3 border-b border-ink/[.06] px-5 py-2.5 last:border-0">
                  <span className="grid size-8 flex-none place-items-center rounded-full bg-blue/[.08] text-sm font-bold text-blue">{e.player.slice(0, 1)}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="block truncate font-semibold">{e.player}</b>
                    <Link href={`/org/t/${e.eventId}`} className="block truncate text-xs text-muted">{e.event}</Link>
                  </span>
                  <span className="text-end">
                    <span className={`block text-xs font-bold ${e.status === "pending" ? "text-warn" : e.status === "approved" ? "text-ok" : "text-muted"}`}>{t.con.entry[e.status as keyof typeof t.con.entry]}</span>
                    <span className="text-[11px] text-muted"><Ltr>{dt.format(e.at)}</Ltr></span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </main>
  );
}
