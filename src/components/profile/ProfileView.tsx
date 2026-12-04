import Link from "next/link";
import type { ReactNode } from "react";
import { fmtDay, r1 } from "@/components/format";
import { Icon } from "@/components/ui";
import { fill, type Dict } from "@/i18n";
import type { Game, ProfileCard, ProfileStats } from "@/lib/data/profile";
import { levelGroup } from "@/lib/levels";
import { intlLocale } from "@/lib/region";

const initials = (name: string) => name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

/** The player card: photo, level, side, member since, then the numbers. Shared by /me and the public /p/:id. */
export function ProfileHero({ t, p, stats, actions }: { t: Dict; p: ProfileCard; stats: ProfileStats; actions?: ReactNode }) {
  const since = new Intl.DateTimeFormat(intlLocale(t.locale), { month: "long", year: "numeric" }).format(p.since);
  return (
    <section className="relative overflow-hidden rounded-[30px] bg-[linear-gradient(150deg,#2a4cff,#1638E8_45%,#0A1A5C)] p-6 text-white md:p-8">
      <div className="pointer-events-none absolute -end-16 -top-16 size-64 rounded-full bg-neon/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-5">
        <span className="relative grid size-24 flex-none place-items-center overflow-hidden rounded-full bg-white/15 font-display text-3xl font-extrabold ring-4 ring-white/25">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.photoUrl ? <img src={p.photoUrl} alt="" className="size-full object-cover" /> : initials(p.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-3xl font-extrabold md:text-4xl">{p.name}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-white/80">
            <span>{fill(t.profile.plays, { side: t.sides[p.side] })}</span>
            <span>{fill(t.profile.memberSince, { date: since })}</span>
          </p>
          {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
        </div>
        <div className="text-center">
          <div className="num font-display text-6xl leading-none font-extrabold text-neon" dir="ltr">{r1(p.rating)}</div>
          <b className="mt-1 block text-sm">{t.levels[levelGroup(p.rating)]!.name}</b>
        </div>
      </div>
      <dl className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([[stats.tournaments, t.profile.stats.tournaments], [stats.matches, t.profile.stats.matches],
          [stats.wins, t.profile.stats.wins], [stats.hours, t.profile.stats.hours]] as const).map(([n, label]) => (
          <div key={label} className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-md">
            <dd className="num font-display text-3xl font-extrabold" dir="ltr">{n}</dd>
            <dt className="text-[13px] text-white/75">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="relative mt-2 text-[12px] text-white/60">{t.profile.hoursNote}</p>
    </section>
  );
}

export function GameList({ t, games }: { t: Dict; games: Game[] }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{t.profile.history}</h2>
      {games.length ? (
        <ul className="glass rounded-[26px] px-4 py-1">
          {games.map((g, i) => {
            const body = (
              <>
                <span className={`grid size-10 flex-none place-items-center rounded-full ${g.kind === "open" ? "bg-[#e3e9ff] text-blue" : "bg-neon/30 text-ink"}`}>
                  <Icon name={g.kind === "open" ? "ball" : "trophy"} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{g.title}</b>
                  <span className="text-[13px] text-muted">
                    {g.kind === "open" ? t.profile.openMatch : t.profile.tournamentMatch}
                    {g.at.getTime() > 0 && <> · {fmtDay(g.at, t.locale)}</>}
                  </span>
                </span>
                {g.result && (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${g.result === "won" ? "bg-ok-bg text-ok" : g.result === "lost" ? "bg-[#fde7ea] text-[#c42a43]" : "bg-ink/5 text-muted"}`}>
                    {t.profile[g.result]}
                  </span>
                )}
              </>
            );
            return (
              <li key={i} className="border-b border-ink/10 last:border-0">
                {g.href ? <Link href={g.href} className="flex items-center gap-3 py-3">{body}</Link> : <div className="flex items-center gap-3 py-3">{body}</div>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="glass rounded-[26px] p-6 text-center text-sm text-muted">{t.profile.noHistory}</p>
      )}
    </section>
  );
}

