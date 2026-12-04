import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RowDelete } from "@/components/admin/AdminForms";
import { fmtDay, fmtTime, r1 } from "@/components/format";
import { Container, Icon, Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { listOpenMatches, listPlayers } from "@/lib/admin/manage";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { listAllTournaments } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";
import { displayPhone } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.admin.title, robots: { index: false } };
}

type Tab = "players" | "tournaments" | "matches";
type Props = { searchParams: Promise<{ tab?: string; q?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/org/admin");
  const db = await getDb();
  if (!(await isAdmin(db, me.id))) notFound();
  const sp = await searchParams;
  const tab: Tab = sp.tab === "tournaments" || sp.tab === "matches" ? sp.tab : "players";
  const q = (sp.q ?? "").slice(0, 60);

  const tabs: [Tab, string][] = [["players", t.admin.tabPlayers], ["tournaments", t.admin.tabTournaments], ["matches", t.admin.tabMatches]];
  const row = "flex flex-wrap items-center gap-3 border-b border-ink/10 py-3 last:border-0";

  return (
    <main>
      <Container className="mt-4">
        <Link href="/org" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.org.dashTitle}</Link>
        <h1 className="mt-3 text-3xl font-extrabold">{t.admin.title}</h1>
        <p className="mt-1 text-muted">{t.admin.sub}</p>

        <nav className="mt-5 flex gap-2 overflow-x-auto">
          {tabs.map(([k, label]) => (
            <Link key={k} href={`/org/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined}
              className={`rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${tab === k ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`}>
              {label}
            </Link>
          ))}
        </nav>

        {tab === "players" && (
          <>
            <form className="mt-4 flex gap-2" action="/org/admin">
              <input type="hidden" name="tab" value="players" />
              <input name="q" defaultValue={q} placeholder={t.admin.search} aria-label={t.admin.search}
                className="min-h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-ink/10 bg-white px-4 outline-none focus:border-blue" />
              <button className="btn btn-ink">{t.admin.searchBtn}</button>
            </form>
            <Players q={q} />
          </>
        )}
        {tab === "tournaments" && <Tournaments />}
        {tab === "matches" && <Matches />}
      </Container>
    </main>
  );

  async function Players({ q }: { q: string }) {
    const list = await listPlayers(db, q);
    if (!list.length) return <p className="glass mt-4 rounded-[26px] p-6 text-center text-muted">{t.admin.noResults}</p>;
    return (
      <ul className="glass mt-4 rounded-[26px] px-4">
        {list.map(p => (
          <li key={p.id} className={row}>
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
    );
  }

  async function Tournaments() {
    const list = await listAllTournaments();
    if (!list.length) return <p className="glass mt-4 rounded-[26px] p-6 text-center text-muted">{t.admin.noResults}</p>;
    return (
      <ul className="glass mt-4 rounded-[26px] px-4">
        {list.map(x => (
          <li key={x.id} className={row}>
            <div className="min-w-0 flex-1">
              <b className="block truncate">{x.name} {x.example && <span className="ms-1 rounded-full bg-ink/5 px-2 text-xs text-muted">{t.admin.example}</span>}</b>
              <span className="text-[13px] text-muted">
                {fmtDay(x.startsAt, t.locale)} · <Ltr>{fmtTime(x.startsAt, t.locale)}</Ltr> · {x.venue} · {fill(t.admin.by, { name: x.organizerName })}
                {" · "}{x.status === "open" || x.status === "running" || x.status === "closed" ? t.admin.statuses[x.status] : x.status}
              </span>
            </div>
            <Link href={`/org/t/${x.id}`} className="btn btn-ghost btn-sm">{t.admin.manageAll}</Link>
            <Link href={`/org/t/${x.id}/edit`} className="btn btn-ghost btn-sm">{t.admin.edit}</Link>
            <RowDelete kind="tournament" id={x.id} name={x.name} />
          </li>
        ))}
      </ul>
    );
  }

  async function Matches() {
    const list = await listOpenMatches(db);
    if (!list.length) return <p className="glass mt-4 rounded-[26px] p-6 text-center text-muted">{t.admin.noResults}</p>;
    return (
      <ul className="glass mt-4 rounded-[26px] px-4">
        {list.map(m => {
          const n = Object.values(m.seats).filter(x => x.kind === "player").length;
          return (
            <li key={m.id} className={row}>
              <div className="min-w-0 flex-1">
                <Link href={`/m/${m.code}`} className="block truncate font-bold">
                  {m.venue}{m.court ? ` · ${m.court}` : ""} {m.example && <span className="ms-1 rounded-full bg-ink/5 px-2 text-xs font-normal text-muted">{t.admin.example}</span>}
                </Link>
                <span className="text-[13px] text-muted">
                  {fmtDay(m.startsAt, t.locale)} · <Ltr>{fmtTime(m.startsAt, t.locale)}</Ltr> · {fill(t.admin.seats, { n })}
                  {m.by && <> · {fill(t.admin.by, { name: m.by })}</>}
                  {m.status === "cancelled" && <> · <b className="text-[#c42a43]">{t.admin.cancelled}</b></>}
                </span>
              </div>
              <Link href={`/org/admin/matches/${m.id}`} className="btn btn-ghost btn-sm">{t.admin.edit}</Link>
              <RowDelete kind="match" id={m.id} name={m.venue} />
            </li>
          );
        })}
      </ul>
    );
  }
}
