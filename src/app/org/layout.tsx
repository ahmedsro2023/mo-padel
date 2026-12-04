import { Suspense } from "react";
import { ConsoleNav } from "@/components/console/ConsoleNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { pendingTotal } from "@/lib/data/console";
import { getDb } from "@/lib/db/client";

/** The organizer console: a side menu on every /org page. Not logged in: the pages send you to log in. */
export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const org = await currentOrganizer();
  if (!org) {
    return <div className="flex min-h-dvh flex-col"><SiteHeader /><div className="flex-1">{children}</div><SiteFooter /></div>;
  }
  const db = await getDb();
  const admin = await isAdmin(db, org.player.id);
  const pending = await pendingTotal(db, admin ? null : org.player.id);
  return (
    <div className="console min-h-dvh bg-[#f1f4fb] lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Suspense>
        <ConsoleNav admin={admin} name={org.player.name} club={org.organizer.club} pending={pending} />
      </Suspense>
      <div className="min-w-0 pb-16">{children}</div>
    </div>
  );
}
