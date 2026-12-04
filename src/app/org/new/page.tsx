import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreateForm } from "@/components/org/CreateForm";
import { Container } from "@/components/ui";
import { getT } from "@/i18n/server";
import { currentOrganizer } from "@/lib/auth/current";
import { COVER_CHOICES } from "@/lib/data/photos";
import { listVenues } from "@/lib/data/venues";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.org.newTitle };
}

export default async function NewTournamentPage() {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org");
  return (
    <main>
      <Container className="mt-6 max-w-6xl">
        <h1 className="mb-6 font-display text-3xl font-bold md:text-4xl">{t.org.newTitle}</h1>
        <CreateForm venues={await listVenues(org.player.id)} covers={COVER_CHOICES} />
      </Container>
    </main>
  );
}
