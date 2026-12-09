import type { ReactNode } from "react";
import { Ltr } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import type { Standing } from "@/lib/engine/social";

/** One court: two pairs and the score (or the score form, for the organizer). */
export function CourtCard({ t, court, a, b, scoreA, scoreB, children }: {
  t: Dict; court: string; a: [string, string]; b: [string, string]; scoreA: number | null; scoreB: number | null; children?: ReactNode;
}) {
  const done = scoreA != null && scoreB != null;
  const side = (names: [string, string], score: number | null, win: boolean) => (
    <div className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 ${win ? "bg-neon/40" : "bg-white/70"}`}>
      <div className="min-w-0 flex-1 text-[15px] leading-tight">
        <b className="block truncate">{names[0]}</b>
        <b className="block truncate">{names[1]}</b>
      </div>
      {score != null && <span className="num font-display text-3xl font-extrabold" dir="ltr">{score}</span>}
    </div>
  );
  return (
    <article className="glass rounded-[24px] p-3">
      <p className="mb-2 px-1 text-xs font-extrabold tracking-wide text-blue uppercase">{fill(t.live.court, { name: court })}</p>
      <div className="flex flex-col gap-1.5">
        {side(a, scoreA, done && scoreA! > scoreB!)}
        {side(b, scoreB, done && scoreB! > scoreA!)}
      </div>
      {children}
    </article>
  );
}

export function StandingsTable({ t, rows, byPoints }: { t: Dict; rows: Standing[]; byPoints: boolean }) {
  if (!rows.length) return <p className="glass rounded-[24px] p-5 text-center text-sm text-muted">{t.live.noStandings}</p>;
  return (
    <div className="glass overflow-x-auto rounded-[24px]">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted">
          <tr className="border-b border-ink/10">
            <th className="px-3 py-2.5 text-start">#</th>
            <th className="py-2.5 text-start">{t.live.players}</th>
            <th className="px-2 py-2.5">{t.live.played}</th>
            <th className="px-2 py-2.5">{t.live.wins}</th>
            <th className="px-2 py-2.5">{t.live.diff}</th>
            <th className="px-3 py-2.5">{t.live.points}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id} className="border-b border-ink/5 last:border-0">
              <td className="px-3 py-2.5 font-bold"><Ltr>{r.rank}</Ltr></td>
              <td className="max-w-[14rem] truncate py-2.5 font-semibold">{r.name}</td>
              <td className="px-2 py-2.5 text-center"><Ltr>{r.played}</Ltr></td>
              <td className={`px-2 py-2.5 text-center ${byPoints ? "" : "font-extrabold"}`}><Ltr>{r.wins}</Ltr></td>
              <td className="px-2 py-2.5 text-center"><Ltr>{r.diff > 0 ? `+${r.diff}` : r.diff}</Ltr></td>
              <td className={`px-3 py-2.5 text-center ${byPoints ? "font-extrabold" : ""}`}><Ltr>{r.pointsFor}</Ltr></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const byPoints = (format: string) => format === "americano" || format === "mexicano" || format === "open" || format === "fixed";
