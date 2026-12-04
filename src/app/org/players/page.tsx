import type { Metadata } from "next";
import Link from "next/link";
import { and, inArray, isNotNull } from "drizzle-orm";
import { AccountsPanel } from "@/components/console/AccountsPanel";
import { Empty, PageHead, Panel, ScopeSwitch } from "@/components/console/Kit";
import { fmtDay } from "@/components/format";
import { Icon, Ltr } from "@/components/ui";
import { getT } from "@/i18n/server";
import { DELETED_NAME } from "@/lib/admin/manage";
import { playerMessage, whatsappToUrl } from "@/lib/links/share";
import { consoleContext } from "@/lib/console/context";
import * as s from "@/lib/db/schema";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.nav.players, robots: { index: false } };
}

type Props = { searchParams: Promise<{ q?: string; sort?: string; ex?: string; tab?: string }> };

/** Everyone who signed up or played at your events: level, how often they come, when they last came. */
export default async function PlayersPage({ searchParams }: Props) {
  const t = await getT();
  const sp = await searchParams;
  const { db, tours, admin, examples, hasExamples } = await consoleContext("/org/players", sp.ex);
  const accounts = admin && sp.tab === "accounts";
  const ids = tours.length ? tours.map(x => x.id) : ["00000000-0000-0000-0000-000000000000"];
  const when = new Map(tours.map(x => [x.id, x.startsAt]));
  const [ent, live] = await Promise.all([
    db.select({ p: s.entries.playerId, t: s.entries.tournamentId }).from(s.entries)
      .where(and(inArray(s.entries.tournamentId, ids), inArray(s.entries.status, ["pending", "approved"]))),
    db.select({ p: s.livePlayers.playerId, t: s.livePlayers.tournamentId }).from(s.livePlayers)
      .where(and(inArray(s.livePlayers.tournamentId, ids), isNotNull(s.livePlayers.playerId))),
  ]);
  const seen = new Map<string, Set<string>>();
  for (const r of [...ent, ...live]) if (r.p) seen.set(r.p, (seen.get(r.p) ?? new Set()).add(r.t));
  const people = seen.size ? await db.select().from(s.players).where(inArray(s.players.id, [...seen.keys()])) : [];
  const q = (sp.q ?? "").trim().toLowerCase();
  const sort = sp.sort === "level" || sp.sort === "recent" ? sp.sort : "events";
  const rows = people.filter(p => p.name !== DELETED_NAME && (!q || p.name.toLowerCase().includes(q))).map(p => {
    const evs = [...seen.get(p.id)!];
    const last = evs.map(e => when.get(e)!).filter(Boolean).sort((a, b) => +b - +a)[0] ?? null;
    const lastTour = tours.filter(x => evs.includes(x.id)).sort((a, b) => +b.startsAt - +a.startsAt)[0] ?? null;
    return { p, events: evs.length, last, lastTour };
  }).sort((a, b) => sort === "level" ? b.p.rating - a.p.rating : sort === "recent" ? +(b.last ?? 0) - +(a.last ?? 0) : b.events - a.events || b.p.rating - a.p.rating);
  const href = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(sort !== "events" && { sort }), ...(sp.ex && { ex: sp.ex }), ...extra });
    return `/org/players${p.size ? `?${p}` : ""}`;
  };
  const th = "px-3 py-3 text-start font-semibold";
  const tabs = admin && (
    <nav aria-label={t.con.nav.players} className="flex w-fit rounded-xl bg-ink/[.06] p-1">
      {([["", t.con.tabAll], ["accounts", t.con.nav.accounts]] as const).map(([k, label]) => (
        <Link key={k} href={k ? `/org/players?tab=${k}` : "/org/players"} aria-current={(k === "accounts") === accounts ? "page" : undefined}
          className="rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=page]:bg-white aria-[current=page]:shadow-sm">{label}</Link>
      ))}
    </nav>
  );
  if (accounts) {
    return (
      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
        <PageHead title={t.con.nav.players} sub={t.con.accountsSub} />
        {tabs}
        <AccountsPanel db={db} q={(sp.q ?? "").trim().slice(0, 60)} />
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.nav.players} sub={t.con.playersSub}
        actions={<>
          {hasExamples && <ScopeSwitch examples={examples} path={href({})} real={t.con.real} withEx={t.con.withExamples} />}
        </>} />
      {tabs}
      <form action="/org/players" className="flex items-center gap-2 rounded-xl border border-ink/[.08] bg-white px-3">
        {sp.ex && <input type="hidden" name="ex" value={sp.ex} />}
        <Icon name="search" className="size-4 text-muted" />
        <input name="q" defaultValue={sp.q} placeholder={t.con.searchPlayers} aria-label={t.con.searchPlayers} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      <Panel pad={false} title={<span className="num" dir="auto">{rows.length} {t.con.nav.players}</span>}>
        {rows.length === 0 ? <div className="p-5"><Empty text={t.con.noPlayers} /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-ink/[.06]">
                  <th className="px-5 py-3 text-start font-semibold">{t.con.col.player}</th>
                  <th className={th}><Link href={href({ sort: "level" })} className={sort === "level" ? "text-ink" : ""}>{t.con.col.level}</Link></th>
                  <th className={th}>{t.con.col.side}</th>
                  <th className={th}><Link href={href({ sort: "events" })} className={sort === "events" ? "text-ink" : ""}>{t.con.col.events}</Link></th>
                  <th className={th}><Link href={href({ sort: "recent" })} className={sort === "recent" ? "text-ink" : ""}>{t.con.col.last}</Link></th>
                  <th className="px-5 py-3 text-end font-semibold">{t.con.col.actions}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, events, last, lastTour }) => (
                  <tr key={p.id} className="border-b border-ink/[.06] last:border-0 hover:bg-ink/[.02]">
                    <td className="px-5 py-2.5">
                      <span className="flex items-center gap-3">
                        <span className="grid size-8 flex-none place-items-center rounded-full bg-blue/[.08] text-sm font-bold text-blue">{p.name.slice(0, 1)}</span>
                        <span className="min-w-0"><b className="block truncate font-semibold">{p.name}</b>{!p.claimedAt && <span className="text-xs text-muted">{t.con.noAccount}</span>}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold"><Ltr>{p.rating.toFixed(1)}</Ltr></td>
                    <td className="px-3 py-2.5 text-muted">{t.sides[p.side]}</td>
                    <td className="px-3 py-2.5"><Ltr>{events}</Ltr></td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">{last ? fmtDay(last, t.locale) : "—"}</td>
                    <td className="px-5 py-2.5 text-end">
                      {p.phone && lastTour && <a href={whatsappToUrl(p.phone, playerMessage(lastTour, p.name, t.locale, t.tpl.approvedText))} target="_blank" rel="noopener" aria-label={t.tpl.send} title={t.tpl.send} className="btn btn-ghost btn-sm"><Icon name="wa" /></a>}
                      {p.claimedAt && <Link href={`/p/${p.id}`} className="btn btn-ghost btn-sm">{t.con.profile}</Link>}
                      {admin && <Link href={`/org/admin/players/${p.id}`} className="btn btn-ghost btn-sm">{t.admin.edit}</Link>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </main>
  );
}
