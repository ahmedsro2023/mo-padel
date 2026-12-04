import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MatchEditForm } from "@/components/admin/AdminForms";
import { dubaiDateTime } from "@/components/format";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { openMatchById } from "@/lib/admin/manage";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.admin.matchTitle, robots: { index: false } };
}

export default async function AdminMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/admin/matches/${id}`);
  const db = await getDb();
  if (!(await isAdmin(db, me.id))) notFound();
  const m = await openMatchById(db, id);
  if (!m) notFound();
  return (
    <main>
      <Container className="mt-4">
        <Link href="/org/admin?tab=matches" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.admin.back}</Link>
        <h1 className="mt-3 mb-5 text-3xl font-extrabold">{t.admin.matchTitle}</h1>
        <MatchEditForm d={{
          id: m.id, venue: m.venue, court: m.court, note: m.note, levelMin: m.levelMin, levelMax: m.levelMax, ...dubaiDateTime(m.startsAt),
        }} />
      </Container>
    </main>
  );
}
