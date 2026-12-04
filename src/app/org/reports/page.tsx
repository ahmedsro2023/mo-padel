import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container, Icon, Ltr } from "@/components/ui";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { portfolio } from "@/lib/data/report";
import { getDb } from "@/lib/db/client";
import { intlLocale } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.report.portfolio, robots: { index: false } };
}

/** The organizer's portfolio: every event, month by month. The admin sees all organizers. */
export default async function ReportsPage() {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/org/reports");
  const db = await getDb();
  const p = await portfolio(db, (await isAdmin(db, me.id)) ? null : me.id);
  const fmt = new Intl.DateTimeFormat(intlLocale(t.locale), { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <main>
      <Container className="mt-4">
        <Link href="/org" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.site.navDashboard}</Link>
        <h1 className="mt-3 text-3xl font-extrabold">{t.report.portfolio}</h1>
        <p className="mt-1 mb-5 text-muted">{t.report.portfolioSub}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {([[t.report.events, p.events], [t.report.totalPlayers, p.players], [t.report.returning, p.returning], [t.report.matches, p.matches]] as const).map(([l, v]) => (
            <div key={l} className="glass rounded-[22px] p-4"><p className="text-xs font-bold text-muted">{l}</p><p className="mt-1 font-display text-3xl font-extrabold"><Ltr>{v}</Ltr></p></div>
          ))}
        </div>
        {p.months.length === 0 ? <p className="glass mt-5 rounded-[24px] p-6 text-center text-muted">{t.report.none}</p> : (
          <div className="glass mt-5 overflow-x-auto rounded-[24px]">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-ink/10">
                  <th className="px-4 py-2.5 text-start">{t.report.month}</th><th className="px-2 py-2.5">{t.report.events}</th>
                  <th className="px-2 py-2.5">{t.report.entries}</th><th className="px-2 py-2.5">{t.report.totalPlayers}</th>
                  <th className="px-2 py-2.5">{t.report.returning}</th><th className="px-4 py-2.5">{t.report.matches}</th>
                </tr>
              </thead>
              <tbody>
                {p.months.map(m => (
                  <tr key={m.month} className="border-b border-ink/5 last:border-0">
                    <td className="px-4 py-2.5 font-semibold">{fmt.format(new Date(`${m.month}-01T00:00:00Z`))}</td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{m.events}</Ltr></td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{m.entries}</Ltr></td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{m.players}</Ltr></td>
                    <td className="px-2 py-2.5 text-center"><Ltr>{m.returning}</Ltr></td>
                    <td className="px-4 py-2.5 text-center"><Ltr>{m.matches}</Ltr></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </main>
  );
}
