import Link from "next/link";
import type { ReactNode } from "react";
import { fmtDay, r1 } from "@/components/format";
import { Icon } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import type { Game, ProfileCard, ProfileStats, RankSpot } from "@/lib/data/profile";
import { LEVEL_GROUPS, levelGroup } from "@/lib/levels";
import { intlLocale } from "@/lib/region";

const initials = (name: string) => name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

/** A dark panel with a small heading, the building block of the player pages. */
export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[24px] border border-white/10 bg-[#0b2150] p-5 md:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-[15px] font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Photo, name, side, member since and the level with how far through it the player is. */
export function ProfileHero({ t, p, actions }: { t: Dict; p: ProfileCard; actions?: ReactNode }) {
  const since = new Intl.DateTimeFormat(intlLocale(t.locale), { month: "long", year: "numeric" }).format(p.since);
  const g = levelGroup(p.rating);
  const band = LEVEL_GROUPS[g]!;
  const through = Math.min(1, Math.max(0, (p.rating - band.min) / (band.max - band.min || 1)));
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-blue p-6 md:p-8">
      <div aria-hidden className="absolute -end-20 -top-24 h-72 w-72 -skew-x-12 rounded-[48px] bg-neon/90" />
      <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
        <div className="flex flex-wrap items-center gap-5">
          <span className="relative grid size-24 flex-none place-items-center overflow-hidden rounded-full bg-[#061638] font-display text-3xl font-bold ring-4 ring-neon md:size-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.photoUrl ? <img src={p.photoUrl} alt="" className="size-full object-cover" /> : initials(p.name)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-3xl font-bold md:text-4xl">{p.name}</h1>
            <ul className="mt-2 flex flex-wrap gap-2 text-[13px]">
              <li className="rounded-full bg-white/15 px-3 py-1">{fill(t.profile.plays, { side: t.sides[p.side] })}</li>
              <li className="rounded-full bg-white/15 px-3 py-1">{fill(t.profile.memberSince, { date: since })}</li>
            </ul>
            {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
          </div>
        </div>
        <div className="relative w-full rounded-[22px] bg-[#061638] p-5 md:w-64">
          <p className="text-[13px] text-white/60">{t.pro.level}</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <b className="num font-display text-5xl leading-none text-neon" dir="ltr">{r1(p.rating)}</b>
            <span className="pb-1 text-sm font-semibold">{t.levels[g]!.name}</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-neon" style={{ width: `${Math.max(6, through * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-white/50" dir="ltr">
            <span>{band.min.toFixed(1)}</span><span>{band.max.toFixed(1)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The numbers row: tournaments, matches, wins, win rate, hours. */
export function StatTiles({ t, stats }: { t: Dict; stats: ProfileStats }) {
  const rate = stats.decided ? `${Math.round((stats.wins / stats.decided) * 100)}%` : "–";
  const tiles: [string | number, string][] = [
    [stats.tournaments, t.profile.stats.tournaments], [stats.matches, t.profile.stats.matches],
    [stats.wins, t.profile.stats.wins], [rate, t.pro.winRate], [stats.hours, t.profile.stats.hours],
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([n, label], i) => (
          <div key={label} className={`rounded-[20px] p-4 ${i === 3 ? "bg-neon text-ink" : "border border-white/10 bg-[#0b2150]"}`}>
            <dd className="num font-display text-3xl font-bold" dir="ltr">{n}</dd>
            <dt className={`mt-1 text-[13px] ${i === 3 ? "text-ink/75" : "text-white/65"}`}>{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[12px] text-white/45">{t.profile.hoursNote}</p>
    </div>
  );
}

/** Last five results as W/L dots. */
export function FormStrip({ t, games }: { t: Dict; games: Game[] }) {
  const last = games.filter(g => g.result === "won" || g.result === "lost").slice(0, 5);
  return (
    <div className="flex items-center gap-3">
      <span className="text-[13px] text-white/60">{t.pro.form}</span>
      {last.length ? (
        <ol className="flex gap-1.5">
          {last.map((g, i) => (
            <li key={i} title={t.profile[g.result as "won" | "lost"]}
              className={`grid size-7 place-items-center rounded-full text-[11px] font-bold ${g.result === "won" ? "bg-neon text-ink" : "bg-[#c42a43] text-white"}`}>
              {t.profile[g.result as "won" | "lost"].slice(0, 1)}
            </li>
          ))}
        </ol>
      ) : <span className="text-[13px] text-white/45">{t.pro.noForm}</span>}
    </div>
  );
}

/** This month and all time, with points and titles. */
export function RankPanel({ t, month, all }: { t: Dict; month: RankSpot | null; all: RankSpot | null }) {
  const cell = (label: string, r: RankSpot | null) => (
    <div className="rounded-2xl bg-white/[.05] p-4">
      <p className="text-[13px] text-white/60">{label}</p>
      {r ? (
        <>
          <b className="num mt-1 block font-display text-3xl" dir="ltr">#{r.rank}</b>
          <span className="text-[12px] text-white/60">{fill(t.pro.of, { n: r.of })} · {fill(t.pro.pts, { n: r.points })}</span>
        </>
      ) : <b className="mt-1 block font-display text-3xl text-white/30">–</b>}
    </div>
  );
  return (
    <Panel title={t.pro.rankTitle} action={<Link href="/rankings" className="text-[13px] font-semibold text-neon">{t.pro.seeRankings}</Link>}>
      <div className="grid grid-cols-2 gap-3">
        {cell(t.pro.rankMonth, month)}
        {cell(t.pro.rankAll, all)}
      </div>
      {all && all.titles > 0 && (
        <p className="mt-3 flex items-center gap-2 text-sm"><Icon name="trophy" className="size-4 text-neon" /> {t.pro.titles}: <b className="num" dir="ltr">{all.titles}</b></p>
      )}
      {!month && !all && <p className="mt-3 text-[13px] text-white/55">{t.pro.noRank}</p>}
    </Panel>
  );
}

export function GameList({ t, games }: { t: Dict; games: Game[] }) {
  return (
    <Panel title={t.profile.history}>
      {games.length ? (
        <ul>
          {games.map((g, i) => {
            const body = (
              <>
                <span className={`grid size-10 flex-none place-items-center rounded-full ${g.kind === "open" ? "bg-white/10" : "bg-neon text-ink"}`}>
                  <Icon name={g.kind === "open" ? "ball" : "trophy"} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[15px]">{g.title}</b>
                  <span className="text-[13px] text-white/55">
                    {g.kind === "open" ? t.profile.openMatch : t.profile.tournamentMatch}
                    {g.at.getTime() > 0 && <> · {fmtDay(g.at, t.locale)}</>}
                  </span>
                </span>
                {g.result && (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${g.result === "won" ? "bg-neon text-ink" : g.result === "lost" ? "bg-[#c42a43] text-white" : "bg-white/10 text-white/70"}`}>
                    {t.profile[g.result]}
                  </span>
                )}
              </>
            );
            return (
              <li key={i} className="border-b border-white/[.07] last:border-0">
                {g.href ? <Link href={g.href} className="flex items-center gap-3 py-3 hover:opacity-85">{body}</Link> : <div className="flex items-center gap-3 py-3">{body}</div>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-center text-sm text-white/55">{t.profile.noHistory}</p>
      )}
    </Panel>
  );
}
