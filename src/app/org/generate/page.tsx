import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightWizard } from "@/components/org/NightWizard";
import { getT } from "@/i18n/server";
import { listPlayers } from "@/lib/admin/manage";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { listAllVenues, listVenues } from "@/lib/data/venues";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.gen.nav, robots: { index: false } };
}

/** Build a social night in four steps and generate its whole schedule. */
export default async function GeneratePage() {
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org/generate");
  const db = await getDb();
  const [venues, roster] = await Promise.all([
    org.organizer.admin ? listAllVenues() : listVenues(org.player.id),
    listPlayers(db, "", 500),
  ]);
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-8">
      <NightWizard venues={venues} organiser={org.player.name}
        roster={roster.map(p => ({ id: p.id, name: p.name, rating: p.rating }))} />
    </main>
  );
}
