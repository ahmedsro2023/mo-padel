import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EditProfile } from "@/components/profile/EditProfile";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { privateDetails, profileCard } from "@/lib/data/profile";
import { displayPhone } from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.profile.editTitle, robots: { index: false } };
}

export default async function EditProfilePage() {
  const t = await getT();
  const me = await currentPlayer();
  if (!me) redirect("/login?next=/me/edit");
  const [card, priv] = await Promise.all([profileCard(me.id), privateDetails(me.id)]);
  return (
    <main>
      <Container className="mt-6 max-w-2xl">
        <Link href="/me" className="inline-flex items-center gap-1 text-sm font-semibold text-blue">
          <Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.profile.back}
        </Link>
        <h1 className="mt-2 mb-5 text-3xl font-extrabold">{t.profile.editTitle}</h1>
        <EditProfile initial={{
          name: me.name, side: me.side, rating: me.rating, phone: priv.phone ? displayPhone(priv.phone) : "", email: priv.email,
          photoUrl: card?.photoUrl ?? null,
        }} />
      </Container>
    </main>
  );
}
