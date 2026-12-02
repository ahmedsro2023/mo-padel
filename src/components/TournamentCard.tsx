import Link from "next/link";
import { t } from "@/i18n";
import { placesLeft, type TournamentView } from "@/lib/data/types";
import { dayOfMonth, fmtDay, fmtTime, r1, shortMonth } from "./format";
import { CapacityBar, Ltr, StatusPill } from "./ui";

const levelRange = (x: TournamentView) => `${r1(x.levelMin)}–${r1(x.levelMax)}`;

export function TournamentCard({ tournament: x }: { tournament: TournamentView }) {
  const left = placesLeft(x);
  const line =
    x.status === "closed" ? `${t.t.champion}: ${x.champion ?? ""}`
    : x.status === "running" ? t.t.running
    : null;
  return (
    <Link href={`/t/${x.slug}`} className="glass grid grid-cols-[62px_1fr] items-center gap-3.5 rounded-[22px] p-3.5">
      <div className="glass-blue rounded-[18px] px-1 py-2 text-center leading-tight">
        <b className="num block font-display text-2xl">{dayOfMonth(x.startsAt)}</b>
        <span className="text-xs opacity-85">{shortMonth(x.startsAt)}</span>
      </div>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-base font-bold">{x.name}</h3>
          <StatusPill status={x.status} full={left === 0} />
        </div>
        <p className="truncate text-[13px] text-muted">{x.venue} · <Ltr>{levelRange(x)}</Ltr></p>
        <div className="mt-2"><CapacityBar value={x.confirmedTeams} max={x.capacity} /></div>
        <p className="mt-1 truncate text-[13px] text-muted">
          {line ?? <><Ltr>{x.confirmedTeams}/{x.capacity}</Ltr> {t.t.teams} · {left > 0 ? <><Ltr>{left}</Ltr> {t.t.placesLeft}</> : t.status.full}</>}
        </p>
      </div>
    </Link>
  );
}

export function FeaturedCard({ tournament: x }: { tournament: TournamentView }) {
  const left = placesLeft(x);
  return (
    <Link href={`/t/${x.slug}`} className="glass-blue flex min-h-[200px] flex-[0_0_86%] snap-center flex-col justify-between rounded-[30px] p-5">
      <span className="ball" aria-hidden="true" />
      <div><StatusPill status={x.status} full={left === 0} onBlue /></div>
      <div>
        <h2 className="text-2xl font-bold">{x.name}</h2>
        <p className="text-sm text-white/80">{fmtDay(x.startsAt)} · <Ltr>{fmtTime(x.startsAt)}</Ltr></p>
        <p className="text-sm text-white/80">{x.venue}</p>
        <div className="mt-3 flex justify-between text-sm text-white/80">
          <span>{t.t.level} <Ltr>{levelRange(x)}</Ltr></span>
          <span>{x.status === "open" ? <><Ltr>{left}</Ltr> {t.t.placesLeft}</> : <><Ltr>{x.confirmedTeams}</Ltr> {t.t.teams}</>}</span>
        </div>
        <div className="mt-2"><CapacityBar value={x.confirmedTeams} max={x.capacity} onBlue /></div>
      </div>
    </Link>
  );
}
