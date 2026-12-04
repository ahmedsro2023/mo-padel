import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PlayerEditForm } from "@/components/admin/AdminForms";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { playerForAdmin } from "@/lib/admin/manage";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { displayPhone } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.admin.playerTitle, robots: { index: false } };
}

export default async function AdminPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/admin/players/${id}`);
  const db = await getDb();
  if (!(await isAdmin(db, me.id))) notFound();
  const p = await playerForAdmin(db, id);
  if (!p) notFound();
  return (
    <main>
      <Container className="mt-4">
        <Link href="/org/players?tab=accounts" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.admin.back}</Link>
        <h1 className="mt-3 mb-5 text-3xl font-extrabold">{t.admin.playerTitle}</h1>
        <PlayerEditForm p={{
          id: p.id, name: p.name, side: p.side, rating: p.rating, phone: p.phone ? displayPhone(p.phone) : "",
          email: p.email ?? "", organizer: p.organizer,
        }} />
      </Container>
    </main>
  );
}
