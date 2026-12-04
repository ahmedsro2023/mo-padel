import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Panel } from "@/components/console/Kit";
import { fmtDay, fmtTime } from "@/components/format";
import { RequestCard } from "@/components/org/ManageClient";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { consoleContext } from "@/lib/console/context";
import { playerMessage } from "@/lib/links/share";
import { listRequests, pendingCounts } from "@/lib/data/tournaments";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.nav.requests, robots: { index: false } };
}

/** Every waiting request, grouped by event, soonest event first. Approve or decline right here. */
export default async function RequestsPage() {
  const t = await getT();
  const { tours } = await consoleContext("/org/requests", "1");
  const counts = await pendingCounts(tours.map(x => x.id));
  const withPending = tours.filter(x => (counts.get(x.id) ?? 0) > 0).sort((a, b) => +a.startsAt - +b.startsAt);
  const groups = [];
  for (const x of withPending) groups.push({ x, reqs: (await listRequests(x.id)).filter(r => r.status === "pending") });
  const total = groups.reduce((a, g) => a + g.reqs.length, 0);

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.nav.requests} sub={total ? fill(t.con.requestsSub, { n: total, e: groups.length }) : t.con.requestsNone} />
      {groups.length === 0 ? <Panel><Empty text={t.dash.allClear} action={<Link href="/org/events" className="btn btn-ghost btn-sm">{t.con.nav.events}</Link>} /></Panel> : groups.map(({ x, reqs }) => (
        <Panel key={x.id}
          title={<Link href={`/org/t/${x.id}`} className="hover:text-blue">{x.name}{x.category && <span className="text-blue"> · {x.category}</span>}</Link>}
          action={<span className="text-xs text-muted">{fmtDay(x.startsAt, t.locale)} · {fmtTime(x.startsAt, t.locale)} · {fill(t.dash.pendingN, { n: reqs.length })}</span>}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {reqs.map(r => <RequestCard key={r.entryId} tournamentId={x.id} request={r} waText={playerMessage(x, r.player.name, t.locale, t.tpl.approvedText)} />)}
          </div>
        </Panel>
      ))}
    </main>
  );
}
