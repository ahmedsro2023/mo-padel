import Link from "next/link";
import { getT } from "@/i18n/server";
import { Container, Icon } from "../ui";
import { Logo } from "./Logo";

export async function SiteFooter() {
  const t = await getT();
  return (
    // on phones the bottom tab bar covers the last ~90px, so the footer pads itself above it
    <footer className="mt-20 border-t border-white/[.06] bg-[#04102b] pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-0">
      <Container className="grid gap-8 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:py-14">
        <div>
          <Logo size={40} onDark />
          <p className="mt-3 max-w-sm text-sm text-white/65">{t.site.footerTag}</p>
          <Link href="/signup" className="btn btn-neon btn-sm mt-5">{t.signup.signUp} <Icon name="chevron" className="size-4 rtl:rotate-180" /></Link>
        </div>
        <nav aria-label={t.site.navTournaments} className="flex flex-col gap-2.5 text-sm text-white/75">
          <b className="mb-1 font-display text-[13px] text-white">{t.land.footerPlay}</b>
          <Link href="/tournaments" className="hover:text-neon">{t.site.navTournaments}</Link>
          <Link href="/matches" className="hover:text-neon">{t.matches.nav}</Link>
          <Link href="/rankings" className="hover:text-neon">{t.rank.nav}</Link>
        </nav>
        <nav aria-label={t.land.footerAccount} className="flex flex-col gap-2.5 text-sm text-white/75">
          <b className="mb-1 font-display text-[13px] text-white">{t.land.footerAccount}</b>
          <Link href="/me" className="hover:text-neon">{t.site.navMine}</Link>
          <Link href="/login" className="hover:text-neon">{t.site.loginPlayer}</Link>
          <Link href="/privacy" className="hover:text-neon">{t.legal.privacy}</Link>
          <Link href="/terms" className="hover:text-neon">{t.legal.terms}</Link>
        </nav>
      </Container>
      <Container className="flex flex-wrap justify-between gap-2 border-t border-white/[.06] py-5 text-xs text-white/45">
        <span>© <bdi dir="ltr">2026</bdi> {t.app.name}. {t.site.rights}</span>
        <a href="https://unsplash.com/s/photos/padel" target="_blank" rel="noopener">{t.site.photos}</a>
      </Container>
    </footer>
  );
}
