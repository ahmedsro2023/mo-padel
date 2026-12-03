import Image from "next/image";
import { filled, spotsText } from "@/components/spots";
import Link from "next/link";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { PHOTOS } from "@/lib/data/photos";
import { placesLeft, type TournamentView } from "@/lib/data/types";
import { levelGroup } from "@/lib/levels";
import { dayOfMonth, fmtDay, fmtTime, r1, shortMonth } from "./format";
import {CapacityBar, Icon, Ltr } from "./ui";
import { ExampleTag, PlayTypeTag, StatusPill } from "./StatusPill";

const levelRange = (x: TournamentView) => `${r1(x.levelMin)}–${r1(x.levelMax)}`;

async function DateTile({ d, className = "" }: { d: Date; className?: string }) {
  const t = await getT();
  return (
    <div className={`glass-blue grid w-14 place-items-center rounded-2xl py-1.5 leading-tight ${className}`}>
      <b className="num font-display text-xl">{dayOfMonth(d)}</b>
      <span className="text-[11px] opacity-85">{shortMonth(d, t.locale)}</span>
    </div>
  );
}

/** Grid card: photo on top, facts below. */
export async function TournamentCard({ tournament: x }: { tournament: TournamentView }) {
  const t = await getT();
  const left = placesLeft(x);
  return (
    <Link href={`/t/${x.slug}`} className="glass group flex flex-col overflow-hidden rounded-[26px] transition-transform hover:-translate-y-0.5">
      <div className="relative aspect-[16/9] overflow-hidden">
        <Image src={x.coverUrl ?? PHOTOS.rackets} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-deep/70 via-transparent to-transparent" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between">
          <div className="flex flex-wrap gap-1.5"><StatusPill status={x.status} full={left === 0} onDark /><PlayTypeTag type={x.playType} onDark />{x.example && <ExampleTag onDark />}</div>
          <DateTile d={x.startsAt} />
        </div>
        <p className="absolute bottom-3 start-3 flex items-center gap-1 text-sm font-semibold text-white">
          <Icon name="pin" className="size-4" /> {x.venue}
        </p>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg leading-snug font-bold">{x.name}</h3>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {x.playType === "social"
            ? <span className="rounded-full bg-ok-bg px-2.5 py-1 text-[#0b5a30]">{t.play.anyLevel}</span>
            : <span className="rounded-full bg-[#e6ecff] px-2.5 py-1 text-blue"><Ltr>{levelRange(x)}</Ltr> · {t.levels[levelGroup(x.levelMin)]!.name}</span>}
          {x.teamCap && <span className="rounded-full bg-ink/5 px-2.5 py-1 text-muted">{t.t.teamCap} <Ltr>{r1(x.teamCap)}</Ltr></span>}
        </div>
        {x.prize && <p className="text-sm text-muted"><Icon name="trophy" className="inline size-4 align-[-3px] text-blue" /> {x.prize}</p>}
        <div className="mt-auto pt-2">
          <CapacityBar value={filled(x).n} max={filled(x).c} />
          <p className="mt-1.5 flex justify-between text-[13px] text-muted">
            <span>{spotsText(t, x)}</span>
            <span className="font-semibold text-ink">
              {x.status === "closed" ? x.champion : x.status === "running" ? t.t.running : left > 0 ? <><Ltr>{left}</Ltr> {t.t.placesLeft}</> : t.status.full}
            </span>
          </p>
        </div>
      </div>
    </Link>
  );
}

/** Tall poster card for featured tournaments. */
export async function PosterCard({ tournament: x }: { tournament: TournamentView }) {
  const t = await getT();
  const left = placesLeft(x);
  return (
    <Link href={`/t/${x.slug}`}
      className="group relative flex aspect-[4/5] w-[78%] flex-none snap-start flex-col justify-end overflow-hidden rounded-[30px] text-white shadow-[0_24px_50px_-24px_rgb(10_26_92/0.8)] sm:w-[46%] lg:w-auto">
      <Image src={x.coverUrl ?? PHOTOS.rackets} alt="" fill sizes="(min-width: 1024px) 25vw, 80vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-deep via-deep/40 to-transparent" />
      <div className="absolute inset-x-4 top-4 flex items-start justify-between">
        <div className="flex flex-wrap gap-1.5"><StatusPill status={x.status} full={left === 0} onDark /><PlayTypeTag type={x.playType} onDark />{x.example && <ExampleTag onDark />}</div>
        <DateTile d={x.startsAt} />
      </div>
      <div className="relative p-5">
        {x.prize && <p className="mb-2 inline-block rounded-full bg-neon px-3 py-1 text-xs font-extrabold text-ink">{x.prize}</p>}
        <h3 className="font-display text-2xl leading-tight font-extrabold">{x.name}</h3>
        <p className="mt-1 text-sm text-white/80">{fmtDay(x.startsAt, t.locale)} · <Ltr>{fmtTime(x.startsAt, t.locale)}</Ltr></p>
        <p className="text-sm text-white/80">{x.venue} · {x.playType === "social" ? t.play.anyLevel : <Ltr>{levelRange(x)}</Ltr>}</p>
        <div className="mt-3"><CapacityBar value={filled(x).n} max={filled(x).c} onBlue /></div>
        <p className="mt-1.5 text-[13px] text-white/80">
          {x.status === "open" ? (left > 0 ? <><Ltr>{left}</Ltr> {t.t.placesLeft}</> : t.status.full) : spotsText(t, x)}
        </p>
      </div>
    </Link>
  );
}
