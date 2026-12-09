import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Panel, ScopeSwitch } from "@/components/console/Kit";
import { fmtDay, fmtTime } from "@/components/format";
import { ShareActions } from "@/components/ShareActions";
import { filled } from "@/components/spots";
import { StatusPill } from "@/components/StatusPill";
import { CapacityBar, Icon } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { matchProgress } from "@/lib/data/console";
import { consoleContext } from "@/lib/console/context";
import { pendingCounts } from "@/lib/data/tournaments";
import { STAGES, stageOf, type Stage } from "@/lib/data/dashboard";
import { shareText, tournamentUrl } from "@/lib/links/share";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.nav.events, robots: { index: false } };
}

type Kind = "all" | "social" | "competition" | "league";
type Props = { searchParams: Promise<{ tab?: string; kind?: string; q?: string; ex?: string; all?: string }> };

/** Every event in one table: filter by stage and type, search by name or place. */
export default async function EventsPage({ searchParams }: Props) {
  const t = await getT();
  const sp = await searchParams;
  const { org, db, tours: scoped, admin, examples, hasExamples } = await consoleContext("/org/events", sp.ex);
  const all = admin && sp.all === "1";
  const tours = admin && !all ? scoped.filter(x => x.organizerId === org.player.id) : scoped;
  const now = new Date();
  const tab = (["all", ...STAGES] as const).includes(sp.tab as Stage) ? (sp.tab as Stage | "all") : "all";
  const kind: Kind = (["social", "competition", "league"] as const).includes(sp.kind as never) ? (sp.kind as Kind) : "all";
  const q = (sp.q ?? "").trim().toLowerCase();
  const kindOf = (x: (typeof tours)[number]): Kind => (x.playType === "social" ? "social" : x.format === "league" ? "league" : "competition");
  const counts = Object.fromEntries((["all", ...STAGES] as const).map(st => [st, tours.filter(x => st === "all" || stageOf(x, now) === st).length]));
  const list = tours
    .filter(x => tab === "all" || stageOf(x, now) === tab)
    .filter(x => kind === "all" || kindOf(x) === kind)
    .filter(x => !q || `${x.name} ${x.category ?? ""} ${x.venue} ${x.organizerName}`.toLowerCase().includes(q))
    .sort((a, b) => (tab === "past" ? +b.startsAt - +a.startsAt : +a.startsAt - +b.startsAt));
  const [pend, prog] = await Promise.all([pendingCounts(list.map(x => x.id)), matchProgress(db, list.map(x => x.id))]);
  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(tab !== "all" && { tab }), ...(kind !== "all" && { kind }), ...(q && { q }), ...(sp.ex && { ex: sp.ex }), ...(all && { all: "1" }), ...over });
    for (const [k, v] of [...p]) if (v === "all" || v === "") p.delete(k);
    return `/org/events${p.size ? `?${p}` : ""}`;
  };
  const chip = "flex-none rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=page]:bg-neon aria-[current=page]:text-ink";

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.nav.events} sub={t.con.eventsSub}
        actions={<>
          {admin && (
            <div className="flex rounded-xl bg-ink/[.06] p-1">
              {([[false, t.con.mine], [true, t.con.allOrganizers]] as const).map(([v, label]) => (
                <Link key={label} href={qs({ all: v ? "1" : "" })} aria-current={v === all} className="rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=true]:bg-neon aria-[current=true]:text-ink">{label}</Link>
              ))}
            </div>
          )}
          {hasExamples && <ScopeSwitch examples={examples} path={qs({})} real={t.con.real} withEx={t.con.withExamples} />}
          <Link href="/org/new" className="btn btn-neon btn-sm"><Icon name="plus" /> {t.dash.newEvent}</Link>
        </>} />

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label={t.con.stage} className="no-scrollbar flex max-w-full overflow-x-auto rounded-xl bg-ink/[.06] p-1">
          {(["all", ...STAGES] as const).map(st => (
            <Link key={st} href={qs({ tab: st })} aria-current={st === tab ? "page" : undefined} className={chip}>
              {st === "all" ? t.con.all : t.dash.tabs[st]} <span className="num text-muted" dir="ltr">{counts[st]}</span>
            </Link>
          ))}
        </nav>
        <nav aria-label={t.con.type} className="no-scrollbar flex max-w-full overflow-x-auto rounded-xl bg-ink/[.06] p-1">
          {(["all", "social", "competition", "league"] as const).map(k => (
            <Link key={k} href={qs({ kind: k })} aria-current={k === kind ? "page" : undefined} className={chip}>
              {k === "all" ? t.con.allTypes : k === "social" ? t.play.social : k === "league" ? t.con.leagueShort : t.play.competition}
            </Link>
          ))}
        </nav>
        <form action="/org/events" className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-ink/[.08] bg-white px-3">
          {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
          {kind !== "all" && <input type="hidden" name="kind" value={kind} />}
          {sp.ex && <input type="hidden" name="ex" value={sp.ex} />}
          {all && <input type="hidden" name="all" value="1" />}
          <Icon name="search" className="size-4 text-muted" />
          <input name="q" defaultValue={sp.q} placeholder={t.con.searchEvents} aria-label={t.con.searchEvents} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
        </form>
      </div>

      <Panel pad={false}>
        {list.length === 0 ? <div className="p-5"><Empty text={t.con.noEvents} action={<Link href="/org/new" className="btn btn-neon btn-sm">{t.dash.newEvent}</Link>} /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-ink/[.06]">
                  <th className="px-5 py-3 text-start font-semibold">{t.con.col.event}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.when}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.type}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.fill}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.matches}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.requests}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t.con.col.status}</th>
                  <th className="px-5 py-3 text-end font-semibold">{t.con.col.actions}</th>
                </tr>
              </thead>
              <tbody>
                {list.map(x => {
                  const f = filled(x);
                  const n = pend.get(x.id) ?? 0;
                  const st = stageOf(x, now);
                  const k = kindOf(x);
                  return (
                    <tr key={x.id} className="border-b border-ink/[.06] align-middle last:border-0 hover:bg-ink/[.02]">
                      <td className="max-w-[18rem] px-5 py-3">
                        <Link href={`/org/t/${x.id}`} className="block truncate font-semibold hover:text-blue">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</Link>
                        <span className="block truncate text-xs text-muted">
                          {x.venue}{admin && x.organizerName && <> · {x.organizerName}</>}{x.example && <> · <span className="font-bold text-warn">{t.con.example}</span></>}{x.isPrivate && <> · {t.ev.private}</>}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{fmtDay(x.startsAt, t.locale)}<span className="block text-xs text-muted">{fmtTime(x.startsAt, t.locale)}</span></td>
                      <td className="px-3 py-3">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${k === "social" ? "bg-neon/60 text-ink" : k === "league" ? "bg-deep/10 text-deep" : "bg-blue/10 text-blue"}`}>
                          {k === "social" ? t.play.social : k === "league" ? t.con.leagueShort : t.play.competition}
                        </span>
                      </td>
                      <td className="w-36 px-3 py-3"><CapacityBar value={f.n} max={f.c} /><span className="num mt-1 block text-xs text-muted" dir="ltr">{f.n}/{f.c}</span></td>
                      <td className="w-36 px-3 py-3">
                        {(() => {
                          const p = prog.get(x.id);
                          if (!p?.total) return <span className="text-xs text-muted">{t.con.act.noMatches}</span>;
                          return <><CapacityBar value={p.played} max={p.total} /><span className="num mt-1 flex justify-between text-xs text-muted" dir="ltr"><span>{fill(t.con.act.progress, { played: p.played, total: p.total })}</span><span>{Math.round((p.played / p.total) * 100)}%</span></span></>;
                        })()}
                      </td>
                      <td className="px-3 py-3">{n > 0 ? <Link href={`/org/t/${x.id}`} className="num rounded-md bg-neon px-2 py-0.5 text-xs font-bold" dir="ltr">{n}</Link> : <span className="text-muted">—</span>}</td>
                      <td className="px-3 py-3"><StatusPill status={x.status} full={f.n >= f.c} /></td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/org/t/${x.id}`} className="btn btn-ink btn-sm">{t.org.manage}</Link>
                          {x.status !== "draft" && (x.playType === "social"
                            ? <Link href={`/org/t/${x.id}/live`} aria-label={t.live.open} title={t.live.open} className="grid size-9 place-items-center rounded-full hover:bg-ink/[.06]"><Icon name="ball" className="size-[18px]" /></Link>
                            : <Link href={`/org/t/${x.id}/draw`} aria-label={t.draw.open} title={t.draw.open} className="grid size-9 place-items-center rounded-full hover:bg-ink/[.06]"><Icon name="trophy" className="size-[18px]" /></Link>)}
                          {st === "past" && <Link href={`/org/t/${x.id}/report`} aria-label={t.report.open} title={t.report.open} className="grid size-9 place-items-center rounded-full hover:bg-ink/[.06]"><Icon name="chart" className="size-[18px]" /></Link>}
                          <Link href={`/org/t/${x.id}/edit`} aria-label={t.admin.editTournament} title={t.admin.editTournament} className="grid size-9 place-items-center rounded-full hover:bg-ink/[.06]"><Icon name="edit" className="size-[18px]" /></Link>
                          {x.status !== "draft" && <ShareActions url={tournamentUrl(x.slug)} text={shareText(x, t.locale)} copyOnly />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </main>
  );
}
