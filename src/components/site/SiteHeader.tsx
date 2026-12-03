import Link from "next/link";
import { getT } from "@/i18n/server";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";
import { Container, Icon } from "../ui";
import { LangToggle } from "./LangToggle";
import { NavLinks } from "./NavLinks";

export async function SiteHeader() {
  const t = await getT();
  const me = await currentPlayer();
  const org = me ? await currentOrganizer() : null;
  const links = [
    { href: "/", label: t.site.navHome },
    { href: "/tournaments", label: t.site.navTournaments },
    { href: "/matches", label: t.matches.nav },
    ...(me ? [{ href: "/me", label: t.site.navMine }] : []),
    org ? { href: "/org", label: t.site.navDashboard } : { href: "/#organizers", label: t.site.navOrganizers },
  ];

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <Container className="py-2.5">
        <div className="glass flex items-center gap-3 rounded-full py-2 ps-4 pe-2 md:gap-6">
          <Link href="/" className="flex items-baseline gap-2 font-display text-xl font-extrabold tracking-tight" aria-label={t.app.name}>
            <span dir="ltr">mo<b className="text-blue">padel</b></span>
            <small className="hidden text-xs font-semibold text-muted sm:inline">{t.app.name}</small>
          </Link>
          <NavLinks links={links} />
          <div className="ms-auto flex items-center gap-2">
            <LangToggle />
            {me ? (
              <Link href={org ? "/org" : "/me"} className="flex items-center gap-2 rounded-full bg-white/80 py-1 ps-1 pe-3 text-sm font-semibold">
                <span className="grid size-8 place-items-center rounded-full bg-[#e3e9ff] text-xs font-bold text-deep">
                  {me.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                </span>
                <span className="max-w-28 truncate">{me.name.split(" ")[0]}</span>
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">{t.site.loginPlayer}</Link>
                <Link href="/login" aria-label={t.site.loginPlayer} className="btn btn-ghost grid size-10 place-items-center !p-0 sm:hidden">
                  <Icon name="user" />
                </Link>
                <Link href="/org/login" className="btn btn-neon btn-sm whitespace-nowrap max-sm:!px-3 max-sm:text-[13px]">{t.site.startOrganizer}</Link>
              </>
            )}
          </div>
        </div>
      </Container>
    </header>
  );
}
