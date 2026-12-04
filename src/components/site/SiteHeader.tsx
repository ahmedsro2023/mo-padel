import Link from "next/link";
import { getT } from "@/i18n/server";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";
import { Container, Icon } from "../ui";
import { LangToggle } from "./LangToggle";
import { NavLinks } from "./NavLinks";
import { Logo } from "./Logo";

export async function SiteHeader() {
  const t = await getT();
  const me = await currentPlayer();
  const org = me ? await currentOrganizer() : null;
  // three places to go; the account button covers "my tournaments" and the dashboard
  const links = [
    { href: "/tournaments", label: t.site.navTournaments },
    { href: "/matches", label: t.matches.nav },
    { href: "/rankings", label: t.rank.nav },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[.06] bg-[#061638]/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <Container className="py-2.5">
        <div className="flex items-center gap-3 py-1 md:gap-8">
          <Link href="/" aria-label={t.app.name} className="-my-1 flex-none">
            <Logo size={36} onDark withArabic={t.locale === "ar" ? t.app.name : undefined} />
          </Link>
          <NavLinks links={links} />
          <div className="ms-auto flex items-center gap-2">
            <LangToggle />
            {me ? (
              <Link href={org ? "/org" : "/me"} className="flex items-center gap-2 rounded-full bg-blue py-1 ps-1 pe-4 text-sm font-semibold text-white">
                <span className="grid size-8 place-items-center rounded-full bg-neon text-xs font-bold text-ink">
                  {me.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                </span>
                <span className="max-w-28 truncate">{me.name.split(" ")[0]}</span>
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden px-2 text-[15px] font-semibold text-white/80 hover:text-white sm:inline">{t.site.loginPlayer}</Link>
                <Link href="/login" aria-label={t.site.loginPlayer} className="grid size-10 place-items-center rounded-full bg-white/10 text-white sm:hidden">
                  <Icon name="user" />
                </Link>
                <Link href="/signup" className="btn btn-sm whitespace-nowrap bg-blue text-white max-sm:!px-3 max-sm:text-[13px]">{t.signup.short}</Link>
              </>
            )}
          </div>
        </div>
      </Container>
    </header>
  );
}
