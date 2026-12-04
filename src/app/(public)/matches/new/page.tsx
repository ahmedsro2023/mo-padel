import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewMatchForm } from "@/components/matches/NewMatchForm";
import { Container } from "@/components/ui";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { listAllVenues } from "@/lib/data/venues";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.matches.newTitle };
}

export default async function NewMatchPage() {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/matches/new");
  const places = await listAllVenues();
  return (
    <main>
      <Container className="mt-6 max-w-5xl">
        <h1 className="mb-6 font-display text-3xl font-bold md:text-4xl">{t.matches.newTitle}</h1>
        <p className="-mt-3 mb-6 text-white/65">{t.matches.pendingHint}</p>
        <NewMatchForm myRating={me.rating} places={places} />
      </Container>
    </main>
  );
}
