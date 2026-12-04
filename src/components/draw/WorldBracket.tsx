import { Icon, Ltr } from "@/components/ui";
import type { Dict } from "@/i18n";
import { sourceLabel, type VMatch } from "./DrawView";

type M = VMatch & { next?: { id: string; slot: "a" | "b" } | null };

/** A team as two first names ("Karim / Mazen"); the full names go in the tooltip. */
const short = (full: string) => full.split("/").map(p => p.trim().split(/\s+/)[0]).join(" / ");

/**
 * The knockout as a World Cup style map: one half of the bracket on each side, both running
 * toward the final in the middle. Winners are lit in lime; slots still waiting say where the team comes from.
 */
export function WorldBracket({ t, matches, name, groupNames }: {
  t: Dict; matches: M[]; name: (id: string) => string; groupNames: string[];
}) {
  const ko = matches.filter(m => m.stage !== "group" && m.stage !== "league");
  const final = ko.find(m => m.stage === "final");
  if (!final) return null;
  const third = ko.find(m => m.stage === "third");
  const champion = final.winner;
  const feeders = (id: string, slot: "a" | "b") => ko.find(m => m.next?.id === id && m.next.slot === slot && m.stage !== "third");

  // columns of one half, from the first round (outside) to the semi-final (next to the final)
  const half = (slot: "a" | "b"): M[][] => {
    const cols: M[][] = [];
    let level = [feeders(final.id, slot)].filter((m): m is M => !!m);
    while (level.length) {
      cols.unshift(level);
      level = level.flatMap(m => [feeders(m.id, "a"), feeders(m.id, "b")]).filter((x): x is M => !!x);
    }
    return cols;
  };
  const left = half("a");
  const right = half("b").reverse();
  const stageName = (ms: M[]) => (ms[0] ? t.draw.stages[ms[0].stage] : "");

  const row = (m: M, team: string | null, src: string | null, score: (s: { a: number; b: number }) => number) => {
    const won = !!m.winner && m.winner === team;
    const lost = !!m.winner && !!team && m.winner !== team;
    return (
      <div className={`flex items-center gap-2 px-2.5 py-1.5 ${won ? "bg-neon text-ink" : lost ? "text-white/45" : ""}`}>
        <span className={`grid size-5 flex-none place-items-center rounded-full text-[10px] font-bold ${won ? "bg-ink text-neon" : "bg-white/10"}`}>
          {team ? name(team).trim().charAt(0) : "?"}
        </span>
        <span title={team ? name(team) : undefined} className={`min-w-0 flex-1 truncate text-[12.5px] ${team ? "font-semibold" : "italic text-white/50"}`}>
          {team ? short(name(team)) : sourceLabel(t, src, groupNames)}
        </span>
        {m.sets && <span className="num flex gap-1.5 font-display text-[12px] font-bold" dir="ltr">{m.sets.map((s, i) => <span key={i}>{score(s)}</span>)}</span>}
      </div>
    );
  };
  const box = (m: M, big = false) => (
    <div key={m.id} className={`overflow-hidden rounded-xl border ${big ? "border-neon/60 bg-[#0b2150] shadow-[0_0_30px_-8px_rgb(214_255_46/.5)]" : "border-white/12 bg-[#0b2150]"} divide-y divide-white/10`}>
      {row(m, m.teamA, m.sourceA, s => s.a)}
      {row(m, m.teamB, m.sourceB, s => s.b)}
    </div>
  );
  const column = (ms: M[], key: string) => (
    <div key={key} className="flex w-44 flex-none flex-col">
      <p className="mb-2 text-center text-[11px] font-bold text-white/55">{stageName(ms)}</p>
      <div className="flex flex-1 flex-col justify-around gap-3">{ms.map(m => box(m))}</div>
    </div>
  );

  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-2">
      <div className="mx-auto flex w-max items-stretch gap-3 rounded-[28px] border border-white/10 bg-[radial-gradient(ellipse_at_center,#11307a_0%,#061638_70%)] p-4 md:p-6" dir="ltr">
        {left.map((ms, i) => column(ms, `l${i}`))}
        <div className="flex w-52 flex-none flex-col items-center justify-center gap-3 px-1">
          <span className={`grid size-16 place-items-center rounded-full ${champion ? "bg-neon text-ink" : "bg-white/10 text-neon"}`}>
            <Icon name="trophy" className="size-8" />
          </span>
          <p className="font-display text-sm font-bold">{t.draw.stages.final}</p>
          <div className="w-full">{box(final, true)}</div>
          {champion && (
            <p className="text-center text-[13px]"><span className="block text-[11px] font-bold text-neon">{t.draw.championLabel}</span><b>{name(champion)}</b></p>
          )}
          {third && (
            <div className="mt-3 w-full opacity-90">
              <p className="mb-1 text-center text-[11px] font-bold text-white/55">{t.draw.stages.third}</p>
              {box(third)}
            </div>
          )}
          {final.at && <p className="text-[11px] text-white/50"><Ltr>{new Date(final.at).toLocaleString(t.locale === "ar" ? "ar-AE" : "en-AE", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dubai" })}</Ltr></p>}
        </div>
        {right.map((ms, i) => column(ms, `r${i}`))}
      </div>
    </div>
  );
}
