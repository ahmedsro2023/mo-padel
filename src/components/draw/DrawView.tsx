import type { ReactNode } from "react";
import { Ltr } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import type { StandingRow } from "@/lib/engine/standings";
import { intlLocale, TZ } from "@/lib/region";

export interface VMatch {
  id: string; stage: "group" | "league" | "r32" | "r16" | "qf" | "sf" | "final" | "third"; round: number; group: number | null;
  teamA: string | null; teamB: string | null; sourceA: string | null; sourceB: string | null;
  sets: { a: number; b: number }[] | null; winner: string | null; resultType: string | null;
  court: string | null; at: string | null; version: number;
}

const POOL = new Set(["group", "league"]);
export const KO_ORDER = ["r32", "r16", "qf", "sf", "third", "final"] as const;

export function sourceLabel(t: Dict, src: string | null, groupNames: string[]): string {
  if (!src) return t.draw.tbd;
  const pos = (n: string) => t.draw.pos[n as keyof typeof t.draw.pos] ?? n;
  let r = /^L(\d+)$/.exec(src);
  if (r) return fill(t.draw.sourceLeague, { pos: pos(r[1]!) });
  r = /^(\d)([A-Z])$/.exec(src);
  if (r) return fill(t.draw.sourceGroup, { pos: pos(r[1]!), g: groupNames[r[2]!.charCodeAt(0) - 65] ?? r[2]! });
  r = /^(\d)#(\d+)$/.exec(src);
  if (r) return fill(t.draw.sourceBest, { pos: pos(r[1]!), n: r[2]! });
  return t.draw.tbd;
}

export const when = (iso: string | null, locale: string) => iso
  ? new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso))
  : "";

export function GroupTables({ t, tables, groupNames, name, qualify = 0 }: {
  t: Dict; tables: StandingRow[][]; groupNames: string[]; name: (id: string) => string;
  /** how many go through from each group (lit in lime) */
  qualify?: number;
}) {
  return (
    <div className="flex flex-col gap-3">
    {qualify > 0 && <p className="flex items-center gap-2 text-[13px] text-muted"><span className="size-3 rounded-sm bg-neon" /> {t.draw.qualifiedLegend}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      {tables.map((rows, gi) => (
        <div key={gi} className="glass overflow-hidden rounded-[24px]">
          <h3 className="px-4 pt-3 font-bold">{groupNames[gi] === "League" ? t.draw.league : fill(t.draw.groupName, { name: groupNames[gi] ?? "" })}</h3>
          <table className="mt-1 w-full table-fixed text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-ink/10">
                <th className="w-9 px-3 py-2 text-start">#</th><th className="py-2 text-start">{t.draw.table.team}</th>
                <th className="w-8 px-1 py-2">{t.draw.table.p}</th><th className="w-8 px-1 py-2">{t.draw.table.w}</th>
                <th className="hidden w-12 px-1 py-2 sm:table-cell">{t.draw.table.sets}</th><th className="w-14 px-1 py-2">{t.draw.table.games}</th>
                <th className="w-12 px-3 py-2">{t.draw.table.pts}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.team} className={`border-b border-ink/5 last:border-0 ${i < qualify ? "bg-neon/35" : ""}`}>
                  <td className="px-3 py-2 font-bold"><Ltr>{i + 1}</Ltr></td>
                  <td className="truncate py-2 font-semibold" title={name(r.team)}>{name(r.team)}</td>
                  <td className="px-1 py-2 text-center"><Ltr>{r.played}</Ltr></td>
                  <td className="px-1 py-2 text-center"><Ltr>{r.won}</Ltr></td>
                  <td className="hidden px-1 py-2 text-center sm:table-cell"><Ltr>{r.setDiff > 0 ? `+${r.setDiff}` : r.setDiff}</Ltr></td>
                  <td className="px-1 py-2 text-center"><Ltr>{r.gameDiff > 0 ? `+${r.gameDiff}` : r.gameDiff}</Ltr></td>
                  <td className="px-3 py-2 text-center font-extrabold"><Ltr>{r.points}</Ltr></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
    </div>
  );
}

/** One match: teams (or where they come from), sets, court and time. */
export function MatchCard({ t, m, name, groupNames, children }: {
  t: Dict; m: VMatch; name: (id: string) => string; groupNames: string[]; children?: ReactNode;
}) {
  const side = (team: string | null, src: string | null, which: "a" | "b") => {
    const won = !!m.winner && m.winner === team;
    return (
      <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${won ? "bg-neon/40" : "bg-white/70"}`}>
        <span className={`min-w-0 flex-1 truncate text-sm ${team ? "font-semibold" : "text-muted"}`}>{team ? name(team) : sourceLabel(t, src, groupNames)}</span>
        {m.sets && <span className="num flex gap-2 font-display font-extrabold" dir="ltr">{m.sets.map((st, i) => <span key={i}>{which === "a" ? st.a : st.b}</span>)}</span>}
      </div>
    );
  };
  const label = POOL.has(m.stage)
    ? (m.group != null && groupNames[m.group] && groupNames[m.group] !== "League" ? fill(t.draw.groupName, { name: groupNames[m.group]! }) : t.draw.stages[m.stage])
    : t.draw.stages[m.stage];
  return (
    <article className="glass rounded-[20px] p-2.5">
      <p className="mb-1.5 flex justify-between gap-2 px-1 text-[11px] font-bold text-muted">
        <span>{label}{m.resultType === "walkover" && <> · {t.draw.walkover}</>}</span>
        <span>{m.court && <>{t.live.court.replace("{name}", m.court)} · </>}<Ltr>{when(m.at, t.locale)}</Ltr></span>
      </p>
      <div className="flex flex-col gap-1">
        {side(m.teamA, m.sourceA, "a")}
        {side(m.teamB, m.sourceB, "b")}
      </div>
      {children}
    </article>
  );
}

/** Knockout rounds side by side. */
export function Bracket({ t, matches, name, groupNames, render }: {
  t: Dict; matches: VMatch[]; name: (id: string) => string; groupNames: string[]; render?: (m: VMatch) => ReactNode;
}) {
  const cols = KO_ORDER.map(st => [st, matches.filter(m => m.stage === st)] as const).filter(([, ms]) => ms.length);
  if (!cols.length) return null;
  return (
    <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
      {cols.map(([st, ms]) => (
        <div key={st} className="flex w-64 flex-none flex-col justify-around gap-3">
          <h3 className="text-sm font-bold text-muted">{t.draw.stages[st]}</h3>
          {ms.map(m => render ? <div key={m.id}>{render(m)}</div> : <MatchCard key={m.id} t={t} m={m} name={name} groupNames={groupNames} />)}
        </div>
      ))}
    </div>
  );
}

export const isPool = (m: VMatch) => POOL.has(m.stage);
