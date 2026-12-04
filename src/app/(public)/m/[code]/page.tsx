import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDay, fmtTime } from "@/components/format";
import { Court } from "@/components/matches/Court";
import { MatchActions } from "@/components/matches/MatchActions";
import { bandLabel, courtLabels } from "@/components/matches/MatchCard";
import { ExampleNote, ExampleTag } from "@/components/StatusPill";
import { Container, Icon } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { findMatchByCode, holdDetails, matchTemplate } from "@/lib/data/matches";
import { partnerSeat } from "@/lib/matches/engine";
import { SITE } from "@/lib/links/share";
import { fillTemplate } from "@/lib/links/templates";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ seat?: string; new?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const m = await findMatchByCode((await params).code, null);
  if (!m) return {};
  const title = `${fmtDay(m.startsAt, t.locale)} ${fmtTime(m.startsAt, t.locale)} · ${m.venue}`;
  return { title, description: fill(t.matches.seatsOpen, { n: m.open }), openGraph: { title, description: t.matches.sub } };
}

export default async function MatchPage({ params, searchParams }: Props) {
  const t = await getT();
  const { code } = await params;
  const sp = await searchParams;
  const me = await currentPlayer();
  const m = await findMatchByCode(code, me?.id ?? null);
  if (!m) notFound();
  const labels = await courtLabels();
  const band = await bandLabel(m);
  const url = `${SITE}/m/${m.code}`;
  const matchTpl = await matchTemplate(m.code);
  const when = `${fmtDay(m.startsAt, t.locale)} ${fmtTime(m.startsAt, t.locale)}`;
  const hold = sp.seat ? await holdDetails(sp.seat) : null;
  const claim = hold && hold.code === m.code && sp.seat ? { token: sp.seat, byName: hold.byName, expired: hold.expired } : null;
  const partnerOpen = !!m.mySeat && m.seats[partnerSeat(m.mySeat)].kind === "open";

  return (
    <main>
      <Container className="mt-4">
        <Link href="/matches" className="inline-flex items-center gap-1 text-sm font-semibold text-muted">
          <Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.matches.title}
        </Link>
      </Container>
      <Container className="mt-3 grid gap-6 md:grid-cols-[1fr_360px] md:items-start">
        <section className="glass rounded-[30px] p-5 md:p-7">
          {m.example && <div className="mb-4 flex flex-col gap-2"><div><ExampleTag /></div><ExampleNote kind="match" /></div>}
          {sp.new === "1" && m.status === "open" && <p className="mb-4 rounded-2xl bg-neon px-4 py-2.5 text-sm font-bold text-ink">{t.org.readyTitle}</p>}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-blue">{fmtDay(m.startsAt, t.locale)}</p>
              <h1 className="font-display text-5xl leading-none font-extrabold"><bdi dir="ltr">{fmtTime(m.startsAt, t.locale)}</bdi></h1>
              <p className="mt-2 text-muted"><Icon name="pin" className="inline size-4 align-[-3px]" /> {m.venue}{m.court ? ` · ${fill(t.matches.court, { c: m.court })}` : ""}</p>
            </div>
            <span className="rounded-full bg-[#e6ecff] px-3 py-1.5 text-sm font-bold text-blue">{m.levelMin <= 0 && m.levelMax >= 7 ? band : <>{t.t.level} <bdi dir="ltr">{band}</bdi></>}</span>
          </div>
          <div className="mt-6"><Court seats={m.seats} pA={m.pA} labels={labels} size="lg" /></div>
          <p className="mt-3 text-sm text-muted">{t.matches.netHint}</p>
          {m.note && <p className="mt-3 rounded-2xl bg-white/70 px-4 py-3 text-sm">{m.note}</p>}
        </section>

        <aside className="md:sticky md:top-24">
          {m.status !== "open" ? (
            <div role="status" className="glass rounded-[26px] p-5">
              <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-neon px-3 py-1 text-[13px] font-bold text-ink"><Icon name="calendar" className="size-4" /> {m.status === "pending" ? t.con.waitingShort : t.con.matchDeclined}</span>
              <p className="font-display text-lg font-bold">{m.status === "pending" ? t.matches.pendingTitle : t.con.matchDeclined}</p>
              {m.status === "pending" && <p className="mt-1 text-sm text-muted">{t.matches.pendingSub}</p>}
            </div>
          ) : (
          <MatchActions
            matchId={m.id} matchUrl={url} example={m.example}
            me={me ? { name: me.name, rating: me.rating, side: me.side } : null}
            mySeat={m.mySeat} myHold={m.myHold ? { token: m.myHold.token, expiresAt: m.myHold.expiresAt.toISOString() } : null}
            partnerSeatOpen={partnerOpen} open={m.open} seats={m.seats} claim={claim}
            shareText={fillTemplate(matchTpl || t.matches.shareText, { when, venue: m.venue, level: band, places: String(m.open), link: url })}
            holdTextVars={{ when, venue: m.venue }} />
          )}
        </aside>
      </Container>
    </main>
  );
}
