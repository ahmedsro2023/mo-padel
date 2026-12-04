import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameList, ProfileHero } from "@/components/profile/ProfileView";
import { Container } from "@/components/ui";
import { getT } from "@/i18n/server";
import { profileCard, profileStats } from "@/lib/data/profile";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await profileCard((await params).id);
  return p ? { title: p.name, robots: { index: false } } : {};
}

/** Public player page: name, level, side and numbers. Never the phone or email. */
export default async function PlayerPage({ params }: Props) {
  const t = await getT();
  const p = await profileCard((await params).id);
  if (!p) notFound();
  const stats = await profileStats(p.id);
  return (
    <main>
      <Container className="mt-6 flex max-w-4xl flex-col gap-6">
        <ProfileHero t={t} p={p} stats={stats} />
        <GameList t={t} games={stats.games} />
      </Container>
    </main>
  );
}
