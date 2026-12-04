import { Suspense } from "react";
import { ConsoleNav } from "@/components/console/ConsoleNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { currentOrganizer } from "@/lib/auth/current";
import { pendingTotal } from "@/lib/data/console";
import { listPendingMatches } from "@/lib/admin/manage";
import { getDb } from "@/lib/db/client";

/** The organizer console: a side menu on every /org page. Not logged in: the pages send you to log in. */
export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const org = await currentOrganizer();
  if (!org) {
    return <div className="site flex min-h-dvh flex-col"><SiteHeader /><div className="flex-1">{children}</div><SiteFooter /></div>;
  }
  const db = await getDb();
  const admin = org.organizer.admin;
  const [pending, waiting] = await Promise.all([pendingTotal(db, admin ? null : org.player.id), admin ? listPendingMatches(db) : Promise.resolve([])]);
  return (
    <div className="console site min-h-dvh bg-[#061638] lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Suspense>
        <ConsoleNav name={org.player.name} club={org.organizer.club} pending={pending} waitingMatches={waiting.length} />
      </Suspense>
      <div className="min-w-0 pb-16">{children}</div>
    </div>
  );
}
