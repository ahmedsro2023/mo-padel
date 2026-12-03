import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { InviteAccept } from "@/components/InviteAccept";
import { fmtDay, r1 } from "@/components/format";
import { Container, Icon, Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { getStore } from "@/lib/apply/dev-store";
import { activeEntry, inviteDetails } from "@/lib/apply/service";
import { currentPlayer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";
import { findBySlug } from "@/lib/data/tournaments";

type Props = { params: Promise<{ slug: string; code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const { code } = await params;
  const d = inviteDetails(getStore(), code);
  return d ? { title: fill(t.invite.title, { name: d.captain.name }), robots: { index: false } } : {};
}

export default async function InvitePage({ params }: Props) {
  const t = await getT();
  const { slug, code } = await params;
  const r = await findBySlug(slug);
  const d = inviteDetails(getStore(), code);
  if (r.kind !== "found" || !d || d.tournament.id !== r.tournament.id) notFound();
  const x = r.tournament;
  const me = await currentPlayer();
  const cap = d.captain;
  const mySide = cap.side === "right" ? t.sides.left : cap.side === "left" ? t.sides.right : t.invite.anySide;
  const blocked = d.invite.usedAt ? "used" : new Date() > d.invite.expiresAt ? "expired" : x.status !== "open" ? "not_open"
    : me?.id === cap.id ? "self" : me && activeEntry(getStore(), x.id, me.id) ? "already_applied" : null;

  return (
    <main>
      <Container className="mt-4 max-w-xl">
        <section className="relative overflow-hidden rounded-[32px] text-white">
          <Image src={x.coverUrl ?? PHOTOS.rackets} alt="" fill priority sizes="600px" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep via-blue/70 to-blue/30" />
          <div className="relative px-6 pt-24 pb-6">
            <h1 className="text-3xl leading-tight font-extrabold">{fill(t.invite.title, { name: cap.name })}</h1>
            <p className="mt-1 text-white/85">{fill(t.invite.sub, { t: x.name, day: fmtDay(x.startsAt, t.locale) })}</p>
          </div>
        </section>
        <div className="glass mt-4 flex flex-col gap-4 rounded-[26px] p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-[#e3e9ff] font-bold text-deep">
              {cap.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
            </span>
            <div><b>{cap.name}</b><br /><span className="text-xs font-bold text-muted">{t.sides[cap.side]} · <Ltr>{r1(cap.rating)}</Ltr></span></div>
          </div>
          <p className="flex items-center gap-2 rounded-2xl bg-ok-bg px-3.5 py-3 text-sm text-[#0b5a30]">
            <Icon name="check" /> {fill(t.invite.youPlay, { side: mySide })}
          </p>
          <p className="text-sm text-muted">{t.invite.noTyping}</p>
          <InviteAccept token={code} slug={x.slug} loggedIn={!!me} blocked={blocked} />
        </div>
      </Container>
    </main>
  );
}
