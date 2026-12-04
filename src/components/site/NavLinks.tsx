"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";
import { Icon, type IconName } from "../ui";

const isActive = (path: string, href: string) =>
  href === "/" ? path === "/" : !href.startsWith("/#") && (path === href || path.startsWith(href + "/"));

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="main" className="hidden items-center gap-1 md:flex">
      {links.map(l => (
        <Link key={l.href} href={l.href} aria-current={isActive(path, l.href) ? "page" : undefined}
          className="rounded-full px-4 py-2 text-[15px] font-semibold text-white/75 transition-colors hover:text-white aria-[current=page]:text-neon">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Phone-only bottom bar; the thumb zone carries navigation. */
export function MobileTabBar({ loggedIn, organizer }: { loggedIn: boolean; organizer: boolean }) {
  const t = useT();
  const path = usePathname();
  const tabs: { href: string; label: string; icon: IconName }[] = [
    { href: "/tournaments", label: t.site.navTournaments, icon: "trophy" },
    { href: "/matches", label: t.matches.nav, icon: "ball" },
    { href: "/rankings", label: t.rank.nav, icon: "chart" },
    organizer ? { href: "/org", label: t.site.navDashboard, icon: "grid" } : { href: loggedIn ? "/me" : "/login", label: t.site.navMine, icon: "user" },
  ];
  // the tournament page and the sign-up sheet use the bottom zone for their own action bar
  if (path.startsWith("/t/") || path === "/org/new") return null;
  return (
    <nav aria-label="tabs" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden">
      <div className="glass-dark mx-auto flex max-w-[480px] rounded-full p-1.5">
        {tabs.map(tab => (
          <Link key={tab.href} href={tab.href} aria-current={isActive(path, tab.href) ? "page" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-0.5 truncate rounded-full px-1 py-1.5 text-[11px] leading-tight font-semibold text-white/65 aria-[current=page]:bg-neon aria-[current=page]:text-ink">
            <Icon name={tab.icon} className="size-5" />
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
