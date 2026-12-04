import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MatchEditForm } from "@/components/admin/AdminForms";
import { dubaiDateTime } from "@/components/format";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { openMatchById } from "@/lib/admin/manage";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.admin.matchTitle, robots: { index: false } };
}

/** The match's creator or the admin can change or delete an open match. */
export default async function OrgMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const org = await currentOrganizer();
  if (!org) redirect(`/login?next=/org/matches/${id}`);
  const m = await openMatchById(await getDb(), id);
  if (!m || (m.createdBy !== org.player.id && !org.organizer.admin)) notFound();
  return (
    <main>
      <Container className="mt-4">
        <Link href="/org/matches" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.con.matchesTitle}</Link>
        <h1 className="mt-3 mb-5 text-3xl font-extrabold">{t.admin.matchTitle}</h1>
        <MatchEditForm d={{
          id: m.id, venue: m.venue, court: m.court, note: m.note, levelMin: m.levelMin, levelMax: m.levelMax, ...dubaiDateTime(m.startsAt),
        }} />
      </Container>
    </main>
  );
}
