"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/actions/auth";
import { Logo } from "@/components/site/Logo";
import { Icon, type IconName } from "@/components/ui";
import { useT } from "@/i18n/client";

interface Item { href: string; label: string; icon: IconName; badge?: number; external?: boolean }

/** Top court lines, drawn faintly behind the menu: the console's one decorative touch. */
function CourtLines() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 264 800" preserveAspectRatio="none" fill="none" stroke="white" strokeOpacity=".09" strokeWidth="1.5">
      <rect x="18" y="18" width="228" height="764" />
      <line x1="18" y1="400" x2="246" y2="400" strokeOpacity=".16" strokeWidth="3" />
      <line x1="18" y1="190" x2="246" y2="190" />
      <line x1="18" y1="610" x2="246" y2="610" />
      <line x1="132" y1="190" x2="132" y2="610" />
    </svg>
  );
}

export function ConsoleNav({ name, club, pending }: { name: string; club: string; pending: number }) {
  const t = useT();
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path, sp]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const groups: { label: string; items: Item[] }[] = [
    { label: t.con.group.run, items: [
      { href: "/org", label: t.con.nav.overview, icon: "grid" },
      { href: "/org/events", label: t.con.nav.events, icon: "calendar" },
      { href: "/org/requests", label: t.con.nav.requests, icon: "inbox", badge: pending },
      { href: "/org/matches", label: t.con.nav.openMatches, icon: "ball" },
    ] },
    { label: t.con.group.people, items: [
      { href: "/org/players", label: t.con.nav.players, icon: "users" },
      { href: "/org/rankings", label: t.con.nav.rankings, icon: "trophy" },
    ] },
    { label: t.con.group.insights, items: [{ href: "/org/reports", label: t.con.nav.reports, icon: "chart" }] },
    { label: t.con.group.account, items: [{ href: "/org/settings", label: t.dash.settings, icon: "settings" }] },
  ];
  const active = (href: string) => {
    if (href === "/org") return path === "/org";
    if (href === "/org/events") return path.startsWith("/org/events") || path.startsWith("/org/t/");
    if (href === "/org/players") return path.startsWith("/org/players") || path.startsWith("/org/admin/players");
    if (href === "/org/matches") return path.startsWith("/org/matches") || path.startsWith("/org/admin/matches");
    return path === href || path.startsWith(`${href}/`);
  };

  const link = (it: Item) => (
    <Link key={it.href} href={it.href} target={it.external ? "_blank" : undefined} aria-current={active(it.href) ? "page" : undefined}
      className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-neon aria-[current=page]:text-ink">
      <Icon name={it.icon} className="size-5 flex-none" />
      <span className="flex-1">{it.label}</span>
      {!!it.badge && <span className="num min-w-6 rounded-full bg-neon px-1.5 text-center text-xs font-bold text-ink group-aria-[current=page]:bg-ink group-aria-[current=page]:text-neon" dir="ltr">{it.badge}</span>}
      {it.external && <Icon name="external" className="size-4 opacity-60" />}
    </Link>
  );

  const panel = (
    <div className="relative flex h-full flex-col overflow-y-auto border-e border-white/10 bg-[#04102b] px-3 pt-4 pb-3 text-white">
      <CourtLines />
      <div className="relative flex items-center justify-between px-2">
        <Link href="/org" aria-label={t.con.nav.overview}><Logo size={32} onDark /></Link>
        <button type="button" onClick={() => setOpen(false)} aria-label={t.con.close} className="grid size-9 place-items-center rounded-full bg-white/10 lg:hidden"><Icon name="x" className="size-5" /></button>
      </div>
      <Link href="/org/new" className="btn btn-neon relative mt-5 w-full"><Icon name="plus" /> {t.dash.newEvent}</Link>
      <nav aria-label={t.con.menu} className="relative mt-4 flex flex-col gap-4">
        {groups.map(g => (
          <div key={g.label}>
            <p className="px-3 pb-1 text-xs font-bold text-white/50">{g.label}</p>
            <div className="flex flex-col gap-1">{g.items.map(link)}</div>
          </div>
        ))}
      </nav>
      <div className="relative mt-auto flex flex-col gap-1 pt-6">
        {link({ href: "/", label: t.con.nav.site, icon: "home", external: true })}
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-white/[.06] px-3 py-2.5">
          <span className="grid size-9 flex-none place-items-center rounded-full bg-neon font-display font-extrabold text-ink">{name.slice(0, 1)}</span>
          <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-sm">{name}</b><span className="block truncate text-xs text-white/60">{club}</span></span>
          <form action={logout}><button aria-label={t.auth.logout} className="grid size-9 place-items-center rounded-full hover:bg-white/10"><Icon name="logout" className="size-5" /></button></form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* phone and tablet: top bar + drawer */}
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/10 bg-[#04102b]/95 px-4 py-2.5 text-white backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label={t.con.menu} aria-expanded={open} className="grid size-10 place-items-center rounded-full bg-white/10"><Icon name="menu" className="size-5" /></button>
        <Link href="/org" className="flex-1"><Logo size={28} onDark /></Link>
        <Link href="/org/requests" aria-label={t.con.nav.requests} className="relative grid size-10 place-items-center rounded-full bg-white/10">
          <Icon name="inbox" className="size-5" />
          {pending > 0 && <span className="num absolute -top-0.5 -end-0.5 rounded-full bg-neon px-1.5 text-[11px] font-bold text-ink" dir="ltr">{pending}</span>}
        </Link>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={t.con.close} onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/50" />
          <div className="absolute inset-y-0 start-0 w-[min(300px,85vw)]">{panel}</div>
        </div>
      )}
      {/* desktop: fixed side menu */}
      <aside className="sticky top-0 hidden h-dvh lg:block">{panel}</aside>
    </>
  );
}
