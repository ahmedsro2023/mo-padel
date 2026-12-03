import Link from "next/link";
import { getT } from "@/i18n/server";
import { Container } from "../ui";

export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="mt-20 hidden md:block">
      <div className="glass-dark rounded-t-[36px]">
        <Container className="grid gap-8 py-12 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl font-extrabold" dir="ltr">mo<b className="text-neon">padel</b></p>
            <p className="mt-2 max-w-sm text-sm text-white/70">{t.site.footerTag}</p>
          </div>
          <nav className="flex flex-col gap-2 text-sm text-white/80">
            <Link href="/tournaments">{t.site.navTournaments}</Link>
            <Link href="/login">{t.site.loginPlayer}</Link>
            <Link href="/me">{t.site.navMine}</Link>
          </nav>
          <nav className="flex flex-col gap-2 text-sm text-white/80">
            <Link href="/org/login">{t.site.startOrganizer}</Link>
            <Link href="/#organizers">{t.site.navOrganizers}</Link>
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
