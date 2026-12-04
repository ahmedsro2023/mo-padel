import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/console/Kit";
import { PlacesManager } from "@/components/org/PlacesManager";
import { getT } from "@/i18n/server";
import { currentOrganizer } from "@/lib/auth/current";
import { listVenues } from "@/lib/data/venues";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.con.placesTitle, robots: { index: false } };
}

/** The organizer's places: the clubs players pick from for open matches and events show on their page. */
export default async function OrgPlacesPage() {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org/places");
  const venues = await listVenues(org.player.id);
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.placesTitle} sub={t.con.placesSub} />
      <PlacesManager venues={venues} />
    </main>
  );
}
