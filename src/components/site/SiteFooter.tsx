import Link from "next/link";
import { getT } from "@/i18n/server";
import { Container } from "../ui";

export async function SiteFooter() {
  const t = await getT();
  return (
    // on phones the bottom tab bar covers the last ~90px, so the footer pads itself above it
    <footer className="mt-16 md:mt-20">
      <div className="glass-dark rounded-t-[32px] pb-[calc(96px+env(safe-area-inset-bottom))] md:rounded-t-[36px] md:pb-0">
        <Container className="grid gap-6 py-8 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr] md:gap-8 md:py-12">
          <div className="sm:col-span-2 md:col-span-1">
            <p className="font-display text-2xl font-extrabold" dir="ltr">mo<b className="text-neon">padel</b></p>
            <p className="mt-2 max-w-sm text-sm text-white/70">{t.site.footerTag}</p>
          </div>
          <nav aria-label={t.site.navTournaments} className="flex flex-col gap-2 text-sm text-white/80">
            <Link href="/tournaments">{t.site.navTournaments}</Link>
            <Link href="/matches">{t.matches.nav}</Link>
            <Link href="/me">{t.site.navMine}</Link>
            <Link href="/login">{t.site.loginPlayer}</Link>
          </nav>
          <nav aria-label={t.site.navOrganizers} className="flex flex-col gap-2 text-sm text-white/80">
            <Link href="/org/login">{t.site.startOrganizer}</Link>
            <Link href="/#organizers">{t.site.navOrganizers}</Link>
            <Link href="/privacy">{t.legal.privacy}</Link>
            <Link href="/terms">{t.legal.terms}</Link>
          </nav>
        </Container>
        <Container className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-5 text-xs text-white/50">
          <span>© <bdi dir="ltr">2026</bdi> {t.app.name}. {t.site.rights}</span>
          <a href="https://unsplash.com/s/photos/padel" target="_blank" rel="noopener">{t.site.photos}</a>
        </Container>
      </div>
    </footer>
  );
}
