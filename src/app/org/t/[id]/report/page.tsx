import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { fmtDay, fmtTime } from "@/components/format";
import { RecapBox } from "@/components/report/RecapBox";
import { Container, Icon, Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { eventReport } from "@/lib/data/report";
import { findById } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.report.title, robots: { index: false } };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="glass rounded-[22px] p-4">
      <p className="text-xs font-bold text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

/** After the event: numbers, podium, attendance export and a recap to share. */
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/t/${id}/report`);
  const x = await findById(id);
  if (!x) notFound();
  const db = await getDb();
  if (x.organizerId !== me.id && !(await isAdmin(db, me.id))) notFound();
  const r = await eventReport(db, x);

  const lines = [
    `${x.name}${x.category ? ` · ${x.category}` : ""}`,
    `${fmtDay(x.startsAt, t.locale)} ${fmtTime(x.startsAt, t.locale)} · ${x.venue}`,
    "",
    fill(t.report.recapNumbers, { players: r.attended ?? r.players, matches: r.matches.played }),
    ...(r.podium.first ? [fill(t.report.recapChamp, { name: r.podium.first })] : []),
    ...(r.podium.second ? [fill(t.report.recapSecond, { name: r.podium.second })] : []),
    ...r.podium.third.map(n => fill(t.report.recapThird, { name: n })),
    ...(r.top.length ? [fill(t.report.recapTop, { list: r.top.map((p, i) => `${i + 1}. ${p.name} (${p.points})`).join("  ") })] : []),
    "",
    t.report.recapThanks,
    t.report.recapBy,
  ];

  return (
    <main>
      <Container className="mt-4">
        <Link href={`/org/t/${x.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-extrabold">{t.report.title}{x.category && <span className="text-blue"> · {x.category}</span>}</h1>
          <a href={`/org/t/${x.id}/report/attendance`} className="btn btn-ghost btn-sm"><Icon name="download" /> {t.report.csv}</a>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t.report.entries} value={<Ltr>{r.entries.approved + r.entries.pending}</Ltr>}
            sub={`${t.report.approved} ${r.entries.approved} · ${t.report.pending} ${r.entries.pending} · ${t.report.rejected} ${r.entries.rejected} · ${t.report.withdrawn} ${r.entries.withdrawn}`} />
          <Stat label={t.report.players} value={<Ltr>{r.players}</Ltr>} sub={r.social ? `${t.report.walkIns} ${r.walkIns}` : `${t.report.teams} ${r.teams} · ${t.report.waitlist} ${r.waitlist}`} />
          {r.attended != null && <Stat label={t.report.attended} value={<Ltr>{r.attended}</Ltr>} />}
          <Stat label={t.report.matches} value={<Ltr>{r.matches.played}</Ltr>}
            sub={`${fill(t.report.of, { n: r.matches.played, total: r.matches.total })}${r.matches.walkovers ? ` · ${t.report.walkovers} ${r.matches.walkovers}` : ""}`} />
          <Stat label={t.report.utilization} value={<Ltr>{r.utilization != null ? pct(r.utilization) : "—"}</Ltr>} sub={r.social ? t.report.utilSocial : t.report.utilComp} />
          <Stat label={t.report.repeat} value={<Ltr>{r.repeat}</Ltr>} sub={t.report.repeatSub} />
          {r.playRest && <Stat label={t.report.playRest} value={<Ltr>{r.playRest.avg.toFixed(1)}</Ltr>}
            sub={fill(t.report.playRestSub, { min: r.playRest.min, max: r.playRest.max, avg: r.playRest.avg.toFixed(1), rounds: r.playRest.rounds })} />}
        </div>

        {(r.podium.first || r.top.length > 0) && (
          <section className="mt-6">
            <h2 className="mb-3 text-xl font-bold">{r.podium.first ? t.report.podium : t.report.top}</h2>
            <ol className="grid gap-2 sm:grid-cols-3">
              {(r.podium.first
                ? [[t.report.first, r.podium.first], [t.report.second, r.podium.second], ...r.podium.third.map(n => [t.report.third, n])]
                : r.top.map((p, i) => [`${i + 1}`, `${p.name} · ${p.points}`])
              ).filter(([, n]) => n).map(([label, n], i) => (
                <li key={i} className={`rounded-[20px] p-4 ${i === 0 ? "bg-ink text-white" : "glass"}`}>
                  <p className={`text-xs font-bold ${i === 0 ? "text-neon" : "text-muted"}`}>{label}</p>
                  <p className="mt-1 font-bold">{n}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="mt-6 glass rounded-[26px] p-5">
          <h2 className="font-bold">{t.report.recap}</h2>
          <p className="mt-1 mb-3 text-[13px] text-muted">{t.report.recapSub}</p>
          <RecapBox text={lines.join("\n")} />
        </section>
      </Container>
    </main>
  );
}
