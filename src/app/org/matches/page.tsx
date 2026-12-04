import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MatchesPanel } from "@/components/console/MatchesPanel";
import { PageHead } from "@/components/console/Kit";
import { getT } from "@/i18n/server";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { listVenues } from "@/lib/data/venues";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.matchesTitle, robots: { index: false } };
}

/** Open matches: the admin sees all, an organizer the ones they created. */
export default async function OrgMatchesPage() {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org/matches");
  const db = await getDb();
  const admin = org.organizer.admin;
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.matchesTitle} sub={admin ? t.con.matchesSubAdmin : t.con.matchesSub} />
      <MatchesPanel db={db} mine={admin ? undefined : org.player.id} places={admin ? undefined : (await listVenues(org.player.id)).map(v => v.name)} />
    </main>
  );
}
