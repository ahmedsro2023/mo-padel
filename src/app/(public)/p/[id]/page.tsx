import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormStrip, GameList, Panel, ProfileHero, RankPanel, StatTiles } from "@/components/profile/ProfileView";
import { Container } from "@/components/ui";
import { getT } from "@/i18n/server";
import { profileCard, profileRank, profileStats } from "@/lib/data/profile";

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
  const [stats, rank] = await Promise.all([profileStats(p.id), profileRank(p.id)]);
  return (
    <main>
      <Container className="mt-6 flex flex-col gap-5">
        <ProfileHero t={t} p={p} />
        <StatTiles t={t} stats={stats} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <GameList t={t} games={stats.games} />
          <aside className="flex min-w-0 flex-col gap-5">
            <RankPanel t={t} month={rank.month} all={rank.all} />
            <Panel><FormStrip t={t} games={stats.games} /></Panel>
          </aside>
        </div>
      </Container>
    </main>
  );
}
