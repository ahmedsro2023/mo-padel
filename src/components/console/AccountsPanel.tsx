import Link from "next/link";
import { RowDelete } from "@/components/admin/AdminForms";
import { Empty, Panel } from "@/components/console/Kit";
import { r1 } from "@/components/format";
import { Icon, Ltr } from "@/components/ui";
import { getT } from "@/i18n/server";
import { listPlayers } from "@/lib/admin/manage";
import type { DB } from "@/lib/db/client";
import { displayPhone } from "@/lib/region";

/** Admin only: every account, with search, edit and delete. Lives on Players > Accounts. */
export async function AccountsPanel({ db, q }: { db: DB; q: string }) {
  const t = await getT();
  const list = await listPlayers(db, q);
  return (
    <>
      <form action="/org/players" className="flex items-center gap-2 rounded-xl border border-ink/[.08] bg-white px-3">
        <input type="hidden" name="tab" value="accounts" />
        <Icon name="search" className="size-4 text-muted" />
        <input name="q" defaultValue={q} placeholder={t.admin.search} aria-label={t.admin.search} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      <Panel pad={false} title={<span className="num" dir="auto">{list.length} {t.con.nav.accounts}</span>}>
        {list.length === 0 ? <div className="p-5"><Empty text={t.admin.noResults} /></div> : (
          <ul>
            {list.map(p => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 border-b border-ink/[.06] px-5 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <b className="block truncate">{p.name}</b>
                  <span className="text-[13px] text-muted">
                    <Ltr>{p.phone ? displayPhone(p.phone) : p.email ?? ""}</Ltr> · <Ltr>{r1(p.rating)}</Ltr> · {t.sides[p.side]}
                    {p.organizer && <> · <b className="text-blue">{t.admin.organizer}</b></>}
                    {!p.hasPassword && <> · {t.admin.noPassword}</>}
                  </span>
                </div>
                <Link href={`/org/admin/players/${p.id}`} className="btn btn-ghost btn-sm">{t.admin.edit}</Link>
                {!p.organizer && <RowDelete kind="player" id={p.id} name={p.name} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
