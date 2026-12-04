import Link from "next/link";
import { RowDelete } from "@/components/admin/AdminForms";
import { Empty, Panel } from "@/components/console/Kit";
import { fmtDay, fmtTime } from "@/components/format";
import { Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { listOpenMatches } from "@/lib/admin/manage";
import type { DB } from "@/lib/db/client";

/** Open (quick-play) matches: all of them for the admin, only your own for an organizer. */
export async function MatchesPanel({ db, mine }: { db: DB; mine?: string }) {
  const t = await getT();
  const list = await listOpenMatches(db, 100, mine);
  return (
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
  );
}
