import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TournamentEditForm } from "@/components/admin/AdminForms";
import { dubaiDateTime } from "@/components/format";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { findById } from "@/lib/data/tournaments";
import { listVenues } from "@/lib/data/venues";
import { getDb } from "@/lib/db/client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.admin.tournamentTitle, robots: { index: false } };
}

/** The tournament's organizer or the admin can change its details or delete it. */
export default async function EditTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const me = await currentPlayer();
  if (!me) redirect(`/login?next=/org/t/${id}/edit`);
  const x = await findById(id);
  if (!x) notFound();
  const admin = await isAdmin(await getDb(), me.id);
  if (x.organizerId !== me.id && !admin) notFound();
  const venues = x.organizerId ? await listVenues(x.organizerId) : [];
  const status = x.status === "running" || x.status === "closed" || x.status === "draft" ? x.status : "open";
  const close = x.applicationsCloseAt ? dubaiDateTime(x.applicationsCloseAt) : null;
  return (
    <main>
      <Container className="mt-4">
        <Link href={`/org/t/${x.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {x.name}</Link>
        <h1 className="mt-3 mb-5 text-3xl font-extrabold">{t.admin.tournamentTitle}</h1>
        <TournamentEditForm d={{
          id: x.id, name: x.name, ...dubaiDateTime(x.startsAt), venueId: x.venueId, venueName: x.venue,
          venues: venues.map(v => ({ id: v.id, name: v.name })), capacity: x.capacity, levelMin: x.levelMin, levelMax: x.levelMax,
          approvalMode: x.approvalMode, prize: x.prize ?? "", rules: x.rules ?? "", status, social: x.playType === "social",
          back: admin && x.organizerId !== me.id ? "/org/events?all=1" : "/org",
          description: x.description ?? "", endTime: x.endsAt ? dubaiDateTime(x.endsAt).time : "",
          closeDate: close?.date ?? "", closeTime: close?.time ?? "18:00", isPrivate: x.isPrivate, courts: x.courts.join(", "),
          category: x.category ?? "", socialEntry: x.socialEntry, shareMessage: x.shareMessage ?? "",
        }} />
      </Container>
    </main>
  );
}
