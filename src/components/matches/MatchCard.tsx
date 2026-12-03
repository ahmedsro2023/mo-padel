import Link from "next/link";
import { fmtTime, r1 } from "@/components/format";
import { Icon } from "@/components/ui";
import { ExampleTag } from "@/components/StatusPill";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import type { MatchView } from "@/lib/data/matches";
import { Court } from "./Court";

export async function courtLabels() {
  const t = await getT();
  return { open: t.matches.open, held: t.matches.held, right: t.sides.right, left: t.sides.left, even: t.matches.even };
}

export async function bandLabel(m: Pick<MatchView, "levelMin" | "levelMax">) {
  const t = await getT();
  return m.levelMin <= 0 && m.levelMax >= 7 ? t.matches.openLevel : `${r1(m.levelMin)}–${r1(m.levelMax)}`;
}

export async function MatchCard({ match: m }: { match: MatchView }) {
  const t = await getT();
  const labels = await courtLabels();
  const spots = m.open === 0 ? t.matches.full : m.open === 1 ? t.matches.oneSeat : fill(t.matches.seatsOpen, { n: m.open });
  return (
    <article className="glass flex flex-col gap-3 rounded-[26px] p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-2xl leading-none font-extrabold"><bdi dir="ltr">{fmtTime(m.startsAt, t.locale)}</bdi></p>
          <p className="mt-1 truncate text-sm text-muted">
            <Icon name="pin" className="inline size-3.5 align-[-2px]" /> {m.venue}{m.court ? ` · ${fill(t.matches.court, { c: m.court })}` : ""}
          </p>
        </div>
        <div className="flex flex-none flex-col items-end gap-1">
          <span className="rounded-full bg-[#e6ecff] px-2.5 py-1 text-xs font-bold text-blue"><bdi dir="ltr">{await bandLabel(m)}</bdi></span>
          {m.example && <ExampleTag />}
        </div>
      </header>
      <Court seats={m.seats} pA={m.pA} labels={labels} />
      <footer className="flex items-center justify-between gap-3">
        <span className={`text-sm font-semibold ${m.open ? "text-ink" : "text-muted"}`}>{spots}</span>
        <Link href={`/m/${m.code}`} className={`btn btn-sm ${m.mySeat ? "btn-ghost" : m.open ? "btn-neon" : "btn-ghost"}`}>
          {m.mySeat ? t.matches.joined : m.open ? t.matches.join : t.matches.full}
        </Link>
      </footer>
    </article>
  );
}
