import { rulesFor } from "@/content/padel-rules";
import type { Metadata } from "next";
import { filled, spotsText } from "@/components/spots";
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
import { coverOf, PHOTOS } from "@/lib/data/photos";
import { findBySlug, listTeams, seriesOf } from "@/lib/data/tournaments";
import { isAdmin } from "@/lib/auth/accounts";
import { signupClosed } from "@/lib/apply/service";
import { getDb } from "@/lib/db/client";
import { publishedDraws } from "@/lib/draw/service";
import { hasLive } from "@/lib/live/service";
import { venueById, venuesByIds } from "@/lib/data/venues";
import { EventTags } from "@/components/StatusPill";
import { placesLeft, type TournamentView } from "@/lib/data/types";
import { levelGroup } from "@/lib/levels";
import { inviteUrl, shareText, tournamentUrl } from "@/lib/links/share";
import { templateOf } from "@/lib/links/templates";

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
  if (x.status === "draft") return { title: x.name, robots: { index: false } };
  const left = placesLeft(x);
  const level = x.playType === "social" ? `${t.play.socialBadge} · ${t.play.anyLevel}` : `${t.t.level} ${r1(x.levelMin)}–${r1(x.levelMax)}`;
  const description = `${fmtDay(x.startsAt, t.locale)} · ${x.venue} · ${level} · ${
    left > 0 ? `${left} ${t.t.placesLeft}` : t.status.full}`;
  return {
    title: x.category ? `${x.name} · ${x.category}` : x.name,
    description,
    ...(x.isPrivate ? { robots: { index: false } } : {}),
    alternates: { canonical: `/t/${x.slug}` },
    openGraph: { title: x.name, description, url: `/t/${x.slug}`, type: "website", locale: t.locale === "ar" ? "ar_AE" : "en_AE", images: x.coverUrl ? [coverOf(x.coverUrl)] : [] },
  };
}

export default async function TournamentPage({ params, searchParams }: Props) {
  const t = await getT();
  const x = await load((await params).slug);
  const via = (await searchParams).via ?? null;
  const [teams, me, place, series, extraPlaces] = await Promise.all([listTeams(x.id), currentPlayer(), venueById(x.venueId), seriesOf(x.seriesId), venuesByIds(x.extraVenueIds ?? [])]);
  // a draft is only for its organizer (and the admin)
  if (x.status === "draft" && !(me && (me.id === x.organizerId || (await isAdmin(await getDb(), me.id))))) notFound();
  const closed = signupClosed({ closesAt: x.applicationsCloseAt }, new Date());
  const live = (await hasLive(await getDb(), [x.id])).has(x.id);
  const draw = (await publishedDraws(await getDb(), [x.id])).has(x.id);
  const social = x.playType === "social";
  const rules = social ? null : rulesFor(x.rules, t.locale);
  const f = filled(x);
  const status = me ? await readTournament(x.id, { players: [me.id] }, st => myStatus(st, me.id, x.id)) : null;
  const left = placesLeft(x);
  const url = tournamentUrl(x.slug);
  const text = shareText({ ...x, channel: undefined }, t.locale);
  const mapUrl = place?.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x.venue} Dubai`)}`;

  const details: [string, React.ReactNode][] = [
    [t.t.format, t.format[x.format]],
    [t.t.match, t.matchFormat[x.matchFormat]],
    ...(social ? [] : [[t.t.teamCap, x.teamCap ? <Ltr key="c">{r1(x.teamCap)}</Ltr> : t.t.none] as [string, React.ReactNode]]),
    [t.t.prize, x.prize ?? t.t.tba],
    ...(x.courts.length ? [[t.ev.courtsLabel, x.courts.join(" · ")] as [string, React.ReactNode]] : []),
    ...(x.applicationsCloseAt ? [[t.ev.signup, closed ? t.ev.closedNote
      : fill(t.ev.closesAt, { date: `${fmtDay(x.applicationsCloseAt, t.locale)} · ${fmtTime(x.applicationsCloseAt, t.locale)}` })] as [string, React.ReactNode]] : []),
    [t.t.organizer, x.organizerName],
  ];

  return (
    <main>
      {/* cover */}
      <section className="relative -mt-[72px] overflow-hidden pt-[72px] text-white">
        <Image src={coverOf(x.coverUrl)} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_26_92/0.35)_0%,rgb(22_56_232/0.7)_55%,rgb(10_26_92/0.95)_100%)]" />
        <Container className="relative pt-4 pb-10 md:pb-14">
          <div className="flex items-center justify-between">
            <Link href="/tournaments" aria-label={t.back} className="grid size-11 place-items-center rounded-full bg-white/15 backdrop-blur-md">
              <Icon name="chevron" className="size-5 ltr:rotate-180" />
            </Link>
            <ShareActions url={url} text={text} dark />
          </div>
          <div className="mt-10 md:mt-16">
            <div className="flex flex-wrap gap-1.5">{!x.example && <StatusPill status={x.status} full={left === 0} onDark />}<EventTags x={x} onDark />{x.example && <ExampleTag onDark />}</div>
            <h1 className="mt-3 max-w-3xl text-4xl leading-tight font-extrabold md:text-6xl">{x.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-white/85">
              <span className="flex items-center gap-1.5"><Icon name="calendar" className="size-4" />{fmtDay(x.startsAt, t.locale)} · <Ltr>{fmtTime(x.startsAt, t.locale)}</Ltr>
                {x.endsAt && <> {fill(t.ev.until, { time: fmtTime(x.endsAt, t.locale) })}</>}</span>
              <span className="flex items-center gap-1.5"><Icon name="pin" className="size-4" />{x.venue}</span>
            </p>
          </div>
        </Container>
      </section>

      <Container className="relative -mt-6 grid gap-6 md:grid-cols-[1fr_320px] md:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <dl className="glass grid grid-cols-2 gap-px overflow-hidden rounded-[26px] md:grid-cols-4">
            {social
              ? <Fact label={t.t.level}>{t.play.anyLevel}<small className="block text-xs font-medium text-muted">{t.play.socialBadge}</small></Fact>
              : <Fact label={t.t.level}><Ltr>{r1(x.levelMin)}–{r1(x.levelMax)}</Ltr><small className="block text-xs font-medium text-muted">{t.levels[levelGroup(x.levelMin)]!.name}</small></Fact>}
            <Fact label={social ? t.play.players : t.t.teams}><Ltr>{f.n} / {f.c}</Ltr><div className="mt-1.5"><CapacityBar value={f.n} max={f.c} /></div></Fact>
            <Fact label={t.t.format}>{t.format[x.format]}</Fact>
            <Fact label={t.site.prize}>{x.prize ?? t.t.tba}</Fact>
          </dl>

          {x.example && <ExampleNote kind="tournament" />}

          {live && (
            <Link href={`/t/${x.slug}/live`} className="flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white">
              <span className="relative flex size-3"><span className="absolute inline-flex size-full animate-ping rounded-full bg-neon opacity-75" /><span className="relative inline-flex size-3 rounded-full bg-neon" /></span>
              <span className="flex-1"><b className="block">{t.live.publicLink}</b><span className="text-sm text-white/75">{t.live.watch}</span></span>
              <Icon name="chevron" className="size-5 rtl:rotate-180" />
            </Link>
          )}

          {draw && (
            <Link href={`/t/${x.slug}/draw`} className="flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white">
              <Icon name="trophy" className="size-5 text-neon" />
              <span className="flex-1"><b className="block">{t.draw.publicLink}</b><span className="text-sm text-white/75">{t.draw.watch}</span></span>
              <Icon name="chevron" className="size-5 rtl:rotate-180" />
            </Link>
          )}

          {series.length > 1 && (
            <nav aria-label={t.ev.categories}>
              <h2 className="mb-2 text-sm font-bold text-muted">{t.ev.categories}</h2>
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {series.map(c => (
                  <Link key={c.id} href={`/t/${c.slug}`} aria-current={c.id === x.id ? "page" : undefined}
                    className={`flex-none rounded-2xl border px-4 py-2.5 text-sm ${c.id === x.id ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`}>
                    <b className="block">{c.category ?? c.name}</b>
                    <span className={c.id === x.id ? "text-white/75" : "text-muted"}><Ltr>{fmtTime(c.startsAt, t.locale)}</Ltr>
                      {c.playType !== "social" && <> · <Ltr>{r1(c.levelMin)}–{r1(c.levelMax)}</Ltr></>}</span>
                  </Link>
                ))}
              </div>
            </nav>
          )}

          {x.description?.trim() && (
            <p className="glass rounded-[26px] p-5 text-[15px] leading-relaxed whitespace-pre-line">{x.description.trim()}</p>
          )}

          {social && (
            <p className="flex items-center gap-3 rounded-[22px] bg-ok-bg px-4 py-3.5 text-sm font-semibold text-[#0b5a30]">
              <Icon name="users" className="size-5" /> {x.socialEntry === "solo" ? t.play.socialNote : `${t.play.socialBadge}: ${t.play.anyLevel}. ${x.socialEntry === "pairs" ? t.ev.pairsSub : t.ev.bothSub}`}
            </p>
          )}

          {status && me && (
            <StatusCard status={status} tournament={{ id: x.id, name: x.name, inviteTemplate: templateOf(x.organizerTemplates, "invite") }} meName={me.name}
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
                <p className="mt-2 text-center text-sm text-muted">{spotsText(t, x)}</p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xl font-bold">{t.place.title}</h2>
            <div className="flex flex-col gap-3">
              {[place, ...extraPlaces].map((v, i) => (
                <div key={v?.id ?? "typed"} className="glass overflow-hidden rounded-[26px] sm:flex">
                  {v?.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.photoUrl} alt={`${t.place.courtPhoto}: ${v.name}`} loading="lazy"
                      className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:w-64" />
                  )}
                  <div className="flex flex-1 flex-col justify-center gap-1 p-5">
                    <p className="flex items-center gap-2 text-lg font-bold"><Icon name="pin" className="size-5 text-blue" /> {v?.name ?? x.venue}</p>
                    {v?.area && <p className="text-sm text-muted">{v.area} · {t.place.city}</p>}
                    <a href={i === 0 ? mapUrl : v?.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v?.name} Dubai`)}`}
                      target="_blank" rel="noopener" className="btn btn-ghost btn-sm mt-2 self-start">{t.place.openMap}</a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {rules && (
            <section id="rules">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold"><Icon name="rules" className="size-5" /> {t.rules.title}</h2>
              <div className="glass rounded-[26px] p-5 text-[15px] leading-relaxed whitespace-pre-line">{rules}</div>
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
            tournament={{ id: x.id, name: x.name, levelMin: x.levelMin, levelMax: x.levelMax, teamCap: x.teamCap, playType: x.playType, rules, socialEntry: x.socialEntry, inviteTemplate: templateOf(x.organizerTemplates, "invite") }}
            me={me ? { name: me.name, rating: me.rating, side: me.side } : null}
            canApply={x.status === "open" && !closed} example={x.example} applied={!!status}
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
