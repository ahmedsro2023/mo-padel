import Link from "next/link";
import { RowDelete } from "@/components/admin/AdminForms";
import { Empty, Panel } from "@/components/console/Kit";
import { fmtDay, fmtTime } from "@/components/format";
import { Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { listOpenMatches, listPendingMatches } from "@/lib/admin/manage";
import { SITE, whatsappToUrl } from "@/lib/links/share";
import { MatchDecision } from "./MatchDecision";
import type { DB } from "@/lib/db/client";

/** Open (quick-play) matches: all of them for the admin, only your own for an organizer. */
export async function MatchesPanel({ db, mine, places }: { db: DB; mine?: string; places?: string[] }) {
  const t = await getT();
  const [list, waiting] = await Promise.all([listOpenMatches(db, 100, mine), listPendingMatches(db)]);
  // the admin confirms every match; an organizer the ones at their own places
  const own = places?.map(p => p.trim().toLowerCase());
  const queue = waiting.filter(m => !own || own.includes(m.venue.trim().toLowerCase()));
  return (
    <>
    {queue.length > 0 && (
      <Panel pad={false} title={<span className="flex items-center gap-2">{t.con.waitingMatches} <span className="num rounded-full bg-neon px-2 text-xs text-ink" dir="ltr">{queue.length}</span></span>}>
        <ul>
          {queue.map(m => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-ink/[.06] px-5 py-3 last:border-0">
              <div className="min-w-0 flex-1">
                <Link href={`/m/${m.code}`} className="block truncate font-bold hover:text-blue">{m.venue}{m.court ? ` · ${m.court}` : ""}</Link>
                <span className="text-[13px] text-muted">
                  {fmtDay(m.startsAt, t.locale)} · <Ltr>{fmtTime(m.startsAt, t.locale)}</Ltr> · <Ltr>{m.levelMin.toFixed(1)}–{m.levelMax.toFixed(1)}</Ltr>
                  {m.by && <> · {fill(t.admin.by, { name: m.by })}</>}
                </span>
                {m.note && <span className="block text-[13px] text-muted">“{m.note}”</span>}
              </div>
              <MatchDecision id={m.id} waUrl={m.phone ? whatsappToUrl(m.phone, fill(t.con.matchConfirmedMsg, { name: m.by ?? "", venue: m.venue, when: `${fmtDay(m.startsAt, t.locale)} ${fmtTime(m.startsAt, t.locale)}`, link: `${SITE}/m/${m.code}` })) : null} />
            </li>
          ))}
        </ul>
      </Panel>
    )}
    <Panel pad={false} title={<span className="num" dir="auto">{list.length} {t.con.matchesTitle}</span>}>
      {list.length === 0 ? <div className="p-5"><Empty text={t.admin.noResults} /></div> : (
        <ul>
          {list.map(m => {
            const n = Object.values(m.seats).filter(x => x.kind === "player").length;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-ink/[.06] px-5 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <Link href={`/m/${m.code}`} className="block truncate font-bold hover:text-blue">
                    {m.venue}{m.court ? ` · ${m.court}` : ""} {m.example && <span className="ms-1 rounded-full bg-ink/5 px-2 text-xs font-normal text-muted">{t.admin.example}</span>}
                  </Link>
                  <span className="text-[13px] text-muted">
                    {fmtDay(m.startsAt, t.locale)} · <Ltr>{fmtTime(m.startsAt, t.locale)}</Ltr> · {fill(t.admin.seats, { n })}
                    {!mine && m.by && <> · {fill(t.admin.by, { name: m.by })}</>}
                    {m.status === "cancelled" && <> · <b className="text-[#c42a43]">{t.admin.cancelled}</b></>}
                    {m.status === "pending" && <> · <b>{t.con.waitingShort}</b></>}
                  </span>
                </div>
                <Link href={`/org/matches/${m.id}`} className="btn btn-ghost btn-sm">{t.admin.edit}</Link>
                <RowDelete kind="match" id={m.id} name={m.venue} />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
    </>
  );
}
