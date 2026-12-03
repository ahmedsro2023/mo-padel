import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { fmtDay, fmtTime, r1 } from "@/components/format";
import { ShareActions } from "@/components/ShareActions";
import { StatusCard } from "@/components/StatusCard";
import { TournamentActions } from "@/components/TournamentActions";
import {CapacityBar, Container, Icon, Ltr } from "@/components/ui";
import { ExampleNote, ExampleTag, StatusPill } from "@/components/StatusPill";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { myStatus } from "@/lib/apply/service";
import { currentPlayer } from "@/lib/auth/current";
import { readTournament } from "@/lib/db/uow";
import { PHOTOS } from "@/lib/data/photos";
import { findBySlug, listTeams } from "@/lib/data/tournaments";
import { placesLeft, type TournamentView } from "@/lib/data/types";
import { levelGroup } from "@/lib/levels";
import { inviteUrl, shareText, tournamentUrl } from "@/lib/links/share";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ via?: string }> };

async function load(slug: string): Promise<TournamentView> {
  const r = await findBySlug(slug);
  if (r.kind === "moved") permanentRedirect(`/t/${r.slug}`);
  if (r.kind === "missing") notFound();
  return r.tournament;
}

/** This is what WhatsApp shows when the link is pasted. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const r = await findBySlug((await params).slug);
  if (r.kind !== "found") return {};
  const x = r.tournament;
  const left = placesLeft(x);
  const description = `${fmtDay(x.startsAt, t.locale)} · ${x.venue} · ${t.t.level} ${r1(x.levelMin)}–${r1(x.levelMax)} · ${
    left > 0 ? `${left} ${t.t.placesLeft}` : t.status.full}`;
  return {
    title: x.name,
    description,
    alternates: { canonical: `/t/${x.slug}` },
    openGraph: { title: x.name, description, url: `/t/${x.slug}`, type: "website", locale: "ar_EG", images: x.coverUrl ? [x.coverUrl] : [] },
  };
}

export default async function TournamentPage({ params, searchParams }: Props) {
  const t = await getT();
  const x = await load((await params).slug);
  const via = (await searchParams).via ?? null;
  const [teams, me] = await Promise.all([listTeams(x.id), currentPlayer()]);
  const status = me ? await readTournament(x.id, { players: [me.id] }, st => myStatus(st, me.id, x.id)) : null;
  const left = placesLeft(x);
  const url = tournamentUrl(x.slug);
  const text = shareText({ ...x, channel: undefined }, t.locale);

  const details: [string, React.ReactNode][] = [
    [t.t.format, t.format[x.format]],
    [t.t.match, t.matchFormat[x.matchFormat]],
    [t.t.teamCap, x.teamCap ? <Ltr key="c">{r1(x.teamCap)}</Ltr> : t.t.none],
    [t.t.prize, x.prize ?? t.t.tba],
    [t.t.organizer, x.organizerName],
  ];

  return (
    <main>
      {/* cover */}
      <section className="relative -mt-[72px] overflow-hidden pt-[72px] text-white">
        <Image src={x.coverUrl ?? PHOTOS.rackets} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_26_92/0.35)_0%,rgb(22_56_232/0.7)_55%,rgb(10_26_92/0.95)_100%)]" />
        <Container className="relative pt-4 pb-10 md:pb-14">
          <div className="flex items-center justify-between">
            <Link href="/tournaments" aria-label={t.back} className="grid size-11 place-items-center rounded-full bg-white/15 backdrop-blur-md">
              <Icon name="chevron" className="size-5 ltr:rotate-180" />
            </Link>
            <ShareActions url={url} text={text} dark />
          </div>
          <div className="mt-10 md:mt-16">
            <div className="flex flex-wrap gap-1.5"><StatusPill status={x.status} full={left === 0} onDark />{x.example && <ExampleTag onDark />}</div>
            <h1 className="mt-3 max-w-3xl text-4xl leading-tight font-extrabold md:text-6xl">{x.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-white/85">
              <span className="flex items-center gap-1.5"><Icon name="calendar" className="size-4" />{fmtDay(x.startsAt, t.locale)} · <Ltr>{fmtTime(x.startsAt, t.locale)}</Ltr></span>
              <span className="flex items-center gap-1.5"><Icon name="pin" className="size-4" />{x.venue}</span>
            </p>
          </div>
        </Container>
      </section>

      <Container className="relative -mt-6 grid gap-6 md:grid-cols-[1fr_320px] md:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <dl className="glass grid grid-cols-2 gap-px overflow-hidden rounded-[26px] md:grid-cols-4">
            <Fact label={t.t.level}><Ltr>{r1(x.levelMin)}–{r1(x.levelMax)}</Ltr><small className="block text-xs font-medium text-muted">{t.levels[levelGroup(x.levelMin)]!.name}</small></Fact>
            <Fact label={t.t.teams}><Ltr>{x.confirmedTeams} / {x.capacity}</Ltr><div className="mt-1.5"><CapacityBar value={x.confirmedTeams} max={x.capacity} /></div></Fact>
            <Fact label={t.t.format}>{t.format[x.format]}</Fact>
            <Fact label={t.site.prize}>{x.prize ?? t.t.tba}</Fact>
          </dl>

          {x.example && <ExampleNote kind="tournament" />}

          {status && me && (
            <StatusCard status={status} tournament={{ id: x.id, name: x.name }} meName={me.name}
              inviteUrl={status.inviteToken ? inviteUrl(x.slug, status.inviteToken) : null} canWithdraw={x.status === "open"} />
          )}

          {x.status === "closed" && x.champion && (
            <section className="glass-blue rounded-[26px] p-6 text-center">
              <Icon name="trophy" className="mx-auto size-9 text-neon" />
              <h2 className="mt-1 text-xl font-bold">{t.t.champion}</h2>
              <p className="text-lg font-bold">{x.champion}</p>
            </section>
          )}

          {teams.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">{t.t.teams}</h2>
              <ul className="glass grid rounded-[26px] px-4 py-1 sm:grid-cols-2 sm:gap-x-6">
                {teams.map(tm => (
                  <li key={tm.id} className="flex items-center gap-3 border-b border-ink/10 py-3">
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate"><b>{tm.right.name}</b> <span className="text-xs font-bold text-muted">{t.sides.right} <Ltr>{r1(tm.right.rating)}</Ltr></span></p>
                      <p className="truncate"><b>{tm.left.name}</b> <span className="text-xs font-bold text-muted">{t.sides.left} <Ltr>{r1(tm.left.rating)}</Ltr></span></p>
                    </div>
                    <span className="num rounded-full bg-ok-bg px-2.5 py-0.5 text-xs font-bold text-ok"><Ltr>{r1(tm.right.rating + tm.left.rating)}</Ltr></span>
                  </li>
                ))}
              </ul>
              {x.confirmedTeams > teams.length && (
                <p className="mt-2 text-center text-sm text-muted">{fill(t.site.teams, { n: x.confirmedTeams, c: x.capacity })}</p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xl font-bold">{t.t.details}</h2>
            <dl className="glass rounded-[26px] px-4 py-1">
              {details.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-ink/10 py-3 last:border-0">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-end font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="md:sticky md:top-24">
          <TournamentActions
            tournament={{ id: x.id, name: x.name, levelMin: x.levelMin, levelMax: x.levelMax, teamCap: x.teamCap }}
            me={me ? { name: me.name, rating: me.rating, side: me.side } : null}
            canApply={x.status === "open" && !x.example} applied={!!status && status.entryStatus !== "rejected"}
            placesLeft={left} url={url} text={text} channelKey={via} />
        </aside>
      </Container>
    </main>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-white/40 px-4 py-3.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-bold">{children}</dd>
    </div>
  );
}
