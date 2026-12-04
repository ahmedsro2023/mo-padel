import Image from "next/image";
import Link from "next/link";
import { Intro } from "@/components/site/Intro";
import { PosterCard, TournamentCard } from "@/components/TournamentCard";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { PHOTOS } from "@/lib/data/photos";
import { listFeatured, listTournaments, siteStats } from "@/lib/data/tournaments";
import { LEVEL_GROUPS } from "@/lib/levels";

function Head({ tag, title, sub, center }: { tag: string; title: string; sub?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <span className="tag">{tag}</span>
      <h2 className="mt-4 text-[28px] leading-tight font-bold md:text-[40px]">{title}</h2>
      {sub && <p className="mt-3 text-white/70 md:text-lg">{sub}</p>}
    </div>
  );
}

export default async function HomePage() {
  const t = await getT();
  const L = t.land;
  const [featured, open, stats] = await Promise.all([listFeatured(), listTournaments({ status: "open" }), siteStats()]);
  const upcoming = open.slice(0, 6);

  return (
    <main className="overflow-x-clip">
      <Intro tagline={t.site.heroKicker} />

      {/* Hero */}
      <section className="relative">
        <Container className="grid items-center gap-12 pt-8 pb-16 md:pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-24">
          <div>
            <span className="tag">{L.kicker}</span>
            <h1 className="mt-5 text-[38px] leading-[1.08] font-bold sm:text-5xl lg:text-[64px]">{L.title}</h1>
            <p className="mt-5 max-w-xl text-base text-white/75 md:text-lg">{L.sub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/tournaments" className="btn btn-neon">{L.cta}</Link>
              <Link href="/matches" className="btn border border-white/25 text-white hover:bg-white/10">{L.cta2}</Link>
            </div>
            {stats.players > 0 && (
              <div className="mt-10 flex items-center gap-4">
                <div className="flex -space-x-3 rtl:space-x-reverse">
                  {[PHOTOS.mixedPair, PHOTOS.celebration, PHOTOS.socialGroup].map(src => (
                    <span key={src} className="relative size-11 overflow-hidden rounded-full border-2 border-[#061638]">
                      <Image src={src} alt="" fill sizes="44px" className="object-cover" />
                    </span>
                  ))}
                </div>
                <p className="text-sm text-white/70"><b className="num block font-display text-xl text-white" dir="ltr">{stats.players}+</b>{L.playing}</p>
              </div>
            )}
          </div>

          <div className="relative mx-auto w-full max-w-[520px]">
            {/* lime slab behind the photo */}
            <div aria-hidden className="absolute -inset-x-3 top-10 bottom-0 -skew-y-6 rounded-[36px] bg-neon" />
            <div className="relative aspect-[4/5] overflow-hidden rounded-[32px]">
              <Image src={PHOTOS.socialGroup} alt="" fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
            </div>
            <Link href="/matches" className="absolute -bottom-6 start-4 flex max-w-[300px] items-center gap-3 rounded-2xl bg-white p-3 pe-4 text-ink shadow-[0_24px_40px_-20px_rgb(0_0_0/.7)] sm:start-[-24px]">
              <span className="relative size-14 flex-none overflow-hidden rounded-xl">
                <Image src={PHOTOS.mixedPair} alt="" fill sizes="56px" className="object-cover" />
              </span>
              <span className="min-w-0 leading-tight">
                <b className="block text-[15px]">{L.openCard}</b>
                <span className="text-[13px] text-[#56607e]">{L.openCardSub}</span>
              </span>
            </Link>
          </div>
        </Container>
      </section>

      {/* Level strip */}
      <section className="bg-blue">
        <Container className="no-scrollbar flex items-center gap-2 overflow-x-auto py-4">
          <span className="flex-none pe-2 font-display text-sm font-bold text-white">{L.levelTitle}</span>
          {LEVEL_GROUPS.map((g, i) => (
            <Link key={i} href={`/tournaments?level=${(g.min + 0.5).toFixed(1)}`}
              className="flex-none rounded-full bg-white/10 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-neon hover:text-ink">
              {t.levels[i]!.name} <bdi dir="ltr" className="opacity-70">{g.min.toFixed(0)}+</bdi>
            </Link>
          ))}
        </Container>
      </section>

      {/* About */}
      <Container className="grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div className="relative grid grid-cols-[1fr_.8fr] gap-4">
          <div className="relative aspect-[3/4] overflow-hidden rounded-[28px]">
            <Image src={PHOTOS.community} alt="" fill sizes="(min-width: 1024px) 320px, 55vw" className="object-cover" />
          </div>
          <div className="flex flex-col gap-4 pt-12">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[28px]">
              <Image src="/photos/mo.webp" alt={L.hosted} fill sizes="(min-width: 1024px) 260px, 45vw" className="object-cover" />
            </div>
            <div className="rounded-2xl bg-neon p-4 text-ink">
              <b className="block font-display text-[15px]">{L.hosted}</b>
              <span className="text-[13px]">{L.hostedSub}</span>
            </div>
          </div>
        </div>
        <div>
          <Head tag={L.aboutTag} title={L.aboutTitle} sub={L.aboutSub} />
          <ul className="mt-6 flex flex-wrap gap-2">
            {L.who.map(w => <li key={w} className="rounded-full border border-white/15 px-3.5 py-1.5 text-sm text-white/85">{w}</li>)}
          </ul>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {([[L.forPlayers, L.players], [L.forOrgs, L.orgs]] as const).map(([h, items]) => (
              <div key={h}>
                <b className="font-display text-[15px]">{h}</b>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {items.map(x => (
                    <li key={x} className="flex gap-2.5 text-sm text-white/80">
                      <span className="grid size-5 flex-none place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-3.5" /></span>{x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Container>

      {/* Video */}
      <Container>
        <section className="relative overflow-hidden rounded-[32px]">
          <video className="aspect-[16/10] w-full object-cover md:aspect-[21/9]" src="/videos/community.mp4" poster={PHOTOS.community}
            autoPlay muted loop playsInline preload="metadata" aria-label={L.videoTitle} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061638]/90 via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 md:p-8">
            <div className="max-w-md">
              <h2 className="text-2xl font-bold md:text-3xl">{L.videoTitle}</h2>
              <p className="mt-1 text-sm text-white/80 md:text-base">{L.videoSub}</p>
            </div>
            {stats.tournaments > 0 && (
              <div className="rounded-2xl bg-neon px-5 py-3 text-ink">
                <b className="num block font-display text-3xl" dir="ltr">{stats.tournaments}</b>
                <span className="text-sm font-semibold">{L.events}</span>
              </div>
            )}
          </div>
        </section>
      </Container>

      {/* Events */}
      <Container className="py-20 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Head tag={L.eventsTag} title={L.eventsTitle} sub={L.eventsSub} />
          <Link href="/tournaments" className="btn btn-ghost btn-sm">{t.site.seeAll}</Link>
        </div>
        {featured.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {featured.map(x => <PosterCard key={x.id} tournament={x} />)}
          </div>
        )}
        {upcoming.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map(x => <TournamentCard key={x.id} tournament={x} />)}
          </div>
        ) : (
          <div className="glass mt-8 rounded-[28px] p-8 text-center md:p-12">
            <h3 className="text-xl font-bold">{t.homeEmpty.title}</h3>
            <p className="mx-auto mt-2 max-w-lg text-muted">{t.homeEmpty.sub}</p>
            <Link href="/matches" className="btn btn-ink mt-5">{t.homeEmpty.matches}</Link>
          </div>
        )}
      </Container>

      {/* Why */}
      <section className="bg-[#04102b] py-20 lg:py-28">
        <Container>
          <Head tag={L.whyTag} title={L.whyTitle} />
          <ul className="mt-10 flex flex-col gap-3">
            {L.why.map((w, i) => (
              <li key={w.h} className={`grid items-center gap-2 rounded-[24px] px-6 py-6 md:grid-cols-[1fr_1.3fr_auto] md:gap-8 md:px-8 ${i === 1 ? "bg-blue" : "border border-white/10"}`}>
                <h3 className="text-xl font-bold md:text-2xl">{w.h}</h3>
                <p className="text-white/75">{w.s}</p>
                <span className={`hidden size-12 place-items-center rounded-full md:grid ${i === 1 ? "bg-neon text-ink" : "bg-white/10"}`}>
                  <Icon name={(["chart", "pulse", "trophy"] as const)[i] ?? "trophy"} className="size-5" />
                </span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Steps + open matches */}
      <Container className="grid gap-10 py-20 lg:grid-cols-[1fr_1fr] lg:py-28">
        <div>
          <Head tag={L.stepsTag} title={t.site.howTitle} />
          <ol className="mt-8 flex flex-col gap-5">
            {L.steps.map((s, i) => (
              <li key={s.h} className="flex gap-4">
                <span className="grid size-12 flex-none place-items-center rounded-full bg-neon font-display text-lg font-bold text-ink" dir="ltr">{i + 1}</span>
                <div><h3 className="text-lg font-bold">{s.h}</h3><p className="text-sm text-white/70">{s.s}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <section className="relative overflow-hidden rounded-[32px] bg-blue">
          <div className="relative h-56">
            <Image src={PHOTOS.celebration} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="p-7">
            <h2 className="text-2xl font-bold">{t.site.mpTitle}</h2>
            <p className="mt-2 text-white/80">{t.site.mpSub}</p>
            <Link href="/matches" className="btn btn-neon mt-6">{t.site.mpCta}</Link>
          </div>
        </section>
      </Container>

      {/* FAQ */}
      <Container className="pb-20 lg:pb-28">
        <Head tag={L.faqTag} title={L.faqTitle} center />
        <div className="mx-auto mt-10 flex max-w-3xl flex-col gap-3">
          {L.faq.map(f => (
            <details key={f.q} className="group rounded-2xl border border-white/10 px-5 open:bg-white/[.04]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid size-8 flex-none place-items-center rounded-full bg-white/10 transition-transform group-open:rotate-45"><Icon name="plus" className="size-4" /></span>
              </summary>
              <p className="pb-5 text-white/75">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>

      {/* Final call */}
      <Container>
        <section className="relative overflow-hidden rounded-[32px] bg-neon px-6 py-12 text-center text-ink md:py-16">
          <h2 className="mx-auto max-w-2xl text-[28px] leading-tight font-bold md:text-[40px]">{L.ctaTitle}</h2>
          <p className="mx-auto mt-3 max-w-lg">{L.ctaSub}</p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="btn btn-ink">{t.signup.signUp}</Link>
            <Link href="/tournaments" className="btn border border-ink/20 text-ink hover:bg-ink/5">{L.cta}</Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
