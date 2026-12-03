import Image from "next/image";
import Link from "next/link";
import { PosterCard, TournamentCard } from "@/components/TournamentCard";
import { Container, Icon, SectionHead, type IconName } from "@/components/ui";
import { getT } from "@/i18n/server";
import { PHOTOS } from "@/lib/data/photos";
import { listFeatured, listTournaments, siteStats } from "@/lib/data/tournaments";
import { LEVEL_GROUPS } from "@/lib/levels";

export default async function HomePage() {
  const t = await getT();
  const [featured, open, stats] = await Promise.all([listFeatured(), listTournaments({ status: "open" }), siteStats()]);
  const upcoming = open.slice(0, 6);

  return (
    <main>
      {/* Hero: the court itself, with the two ways in */}
      <section className="relative -mt-[72px] overflow-hidden pt-[72px]">
        <Image src={PHOTOS.hero} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(200deg,rgb(10_26_92/0.35)_0%,rgb(22_56_232/0.78)_55%,rgb(10_26_92/0.96)_100%)]" />
        <Container className="relative py-14 text-white md:py-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-md">
            <span className="size-2 rounded-full bg-neon" /> {t.site.heroKicker}
          </p>
          <h1 className="mt-4 max-w-3xl text-[40px] leading-[1.15] font-extrabold md:text-6xl">
            {t.site.heroTitle}
            <span className="block bg-gradient-to-l from-neon to-[#9fd0ff] bg-clip-text text-transparent">{t.site.heroTitle2}</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/85 md:text-lg">{t.site.heroSub}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn btn-neon">{t.site.heroPlayer}</Link>
            <Link href="/org/login" className="btn border border-white/30 bg-white/10 text-white backdrop-blur-md">
              {t.site.heroOrganizer} <Icon name="back" className="size-4 ltr:rotate-180" />
            </Link>
          </div>
          {/* real counts only, and only once there is something to count */}
          {stats.tournaments > 0 && <dl className="mt-10 flex flex-wrap gap-3">
            {([[stats.players, t.site.statPlayers], [stats.tournaments, t.site.statTournaments], [stats.clubs, t.site.statClubs]] as [number, string][])
              .filter(([n]) => n > 0).map(([n, l]) => (
              <div key={String(l)} className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-md">
                <dt className="sr-only">{l}</dt>
                <dd><b className="num font-display text-2xl" dir="ltr">{n}</b> <span className="text-sm text-white/80">{l}</span></dd>
              </div>
            ))}
          </dl>}
        </Container>
      </section>

      {/* Quick level finder */}
      <Container className="relative -mt-7">
        <div className="glass no-scrollbar flex items-center gap-2 overflow-x-auto rounded-full p-2">
          <span className="flex-none px-3 text-sm font-bold">{t.site.findLevel}</span>
          {LEVEL_GROUPS.map((g, i) => (
            <Link key={i} href={`/tournaments?level=${(g.min + 0.5).toFixed(1)}`}
              className="flex-none rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold whitespace-nowrap hover:border-blue">
              {t.levels[i]!.name} <bdi dir="ltr" className="text-muted">{g.min.toFixed(0)}+</bdi>
            </Link>
          ))}
        </div>
      </Container>

      {featured.length > 0 && (
        <Container className="mt-14">
          <SectionHead title={t.site.featuredTitle} sub={t.site.featuredSub} />
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {featured.map(x => <PosterCard key={x.id} tournament={x} />)}
          </div>
        </Container>
      )}

      <Container className="mt-14">
        <SectionHead title={t.site.upcomingTitle} sub={t.site.upcomingSub}
          action={<Link href="/tournaments" className="btn btn-ghost btn-sm flex-none">{t.site.seeAll}</Link>} />
        {upcoming.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map(x => <TournamentCard key={x.id} tournament={x} />)}
          </div>
        ) : (
          <div className="glass rounded-[30px] p-8 text-center md:p-12">
            <h3 className="text-xl font-bold">{t.homeEmpty.title}</h3>
            <p className="mx-auto mt-2 max-w-lg text-muted">{t.homeEmpty.sub}</p>
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/matches" className="btn btn-neon">{t.homeEmpty.matches}</Link>
              <Link href="/org/login" className="btn btn-ghost">{t.homeEmpty.organize}</Link>
            </div>
          </div>
        )}
      </Container>

      {/* Players: a real sequence, so it is numbered */}
      <Container className="mt-20">
        <SectionHead title={t.site.howTitle} />
        <ol className="grid gap-4 md:grid-cols-3">
          {[[t.site.how1, t.site.how1Sub], [t.site.how2, t.site.how2Sub], [t.site.how3, t.site.how3Sub]].map(([h, s], i) => (
            <li key={h} className="glass rounded-[26px] p-6">
              <span className="grid size-11 place-items-center rounded-full bg-blue font-display text-lg font-extrabold text-white" dir="ltr">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{h}</h3>
              <p className="mt-1 text-sm text-muted">{s}</p>
            </li>
          ))}
        </ol>
      </Container>

      {/* Organizers */}
      <Container className="mt-20" >
        <section id="organizers" className="glass-dark relative grid scroll-mt-24 overflow-hidden rounded-[36px] md:grid-cols-2">
          <div className="relative min-h-60 md:order-2 md:min-h-full">
            <Image src={PHOTOS.indoor} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent md:bg-gradient-to-l" />
          </div>
          <div className="relative p-7 md:p-10">
            <h2 className="text-3xl font-extrabold md:text-4xl">{t.site.orgTitle}</h2>
            <p className="mt-2 text-white/75">{t.site.orgSub}</p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {([
                ["link", t.site.orgF1, t.site.orgF1Sub], ["check", t.site.orgF2, t.site.orgF2Sub],
                ["users", t.site.orgF3, t.site.orgF3Sub], ["share", t.site.orgF4, t.site.orgF4Sub],
              ] as [IconName, string, string][]).map(([ic, h, s]) => (
                <li key={h} className="flex gap-3">
                  <span className="grid size-10 flex-none place-items-center rounded-2xl bg-neon text-ink"><Icon name={ic} /></span>
                  <div><b className="block text-sm">{h}</b><span className="text-[13px] text-white/65">{s}</span></div>
                </li>
              ))}
            </ul>
            <Link href="/org/login" className="btn btn-neon mt-8">{t.site.orgCta}</Link>
          </div>
        </section>
      </Container>

      {/* Web app */}
      <Container className="mt-20">
        <section className="glass grid items-center gap-6 rounded-[36px] p-7 md:grid-cols-[1fr_auto] md:p-10">
          <div>
            <h2 className="text-2xl font-extrabold md:text-3xl">{t.site.appTitle}</h2>
            <p className="mt-2 max-w-lg text-muted">{t.site.appSub}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold">
              <Icon name="download" className="size-4 text-blue" /> {t.site.appStep}
            </p>
          </div>
          <div className="relative mx-auto h-56 w-36 overflow-hidden rounded-[28px] border-4 border-ink shadow-[0_24px_50px_-20px_rgb(10_26_92/0.6)]">
            <Image src={PHOTOS.player} alt="" fill sizes="144px" className="object-cover" />
            <div className="absolute inset-x-2 bottom-2 rounded-2xl bg-white/90 p-2 text-center text-[11px] font-bold">{t.apply.cta}</div>
          </div>
        </section>
      </Container>
    </main>
  );
}
