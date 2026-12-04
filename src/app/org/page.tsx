import type { Metadata } from "next";
import { filled, spotsText } from "@/components/spots";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/components/auth/LoginPanel";
import { AdminResetCard } from "@/components/org/AdminResetCard";
import { ExamplesCard } from "@/components/org/ExamplesCard";
import { getDb } from "@/lib/db/client";
import { exampleCounts } from "@/lib/db/seed-demo";
import { fmtDay } from "@/components/format";
import { ShareActions } from "@/components/ShareActions";
import {CapacityBar, Container, Icon } from "@/components/ui";
import { StatusPill } from "@/components/StatusPill";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";
import { listByOrganizer, pendingCounts } from "@/lib/data/tournaments";
import { placesLeft } from "@/lib/data/types";
import { shareText, tournamentUrl } from "@/lib/links/share";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.org.dashTitle };
}

export default async function OrgDashboard() {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org");
  const db = await getDb();
  const [admin, mine, examples] = await Promise.all([isAdmin(db, org.player.id), listByOrganizer(org.player.id), exampleCounts(db)]);
  const counts = await pendingCounts(mine.map(x => x.id));
  const pend = mine.map(x => counts.get(x.id) ?? 0);
  const active = mine.filter(x => x.status === "open" || x.status === "running").length;

  return (
    <main>
      <Container className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue">{org.organizer.club}</p>
            <h1 className="text-3xl font-extrabold">{t.org.dashTitle}</h1>
            <p className="mt-1 text-muted">{t.org.dashSub}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/org/new" className="btn btn-neon"><Icon name="plus" /> {t.org.newCta}</Link>
            <Link href="/org/reports" className="btn btn-ghost">{t.report.portfolio}</Link>
            {admin && <Link href="/org/admin" className="btn btn-ink">{t.admin.link}</Link>}
            <form action={logout}><button className="btn btn-ghost">{t.auth.logout}</button></form>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-3">
          {[[active, t.org.statLive], [pend.reduce((a, b) => a + b, 0), t.org.statPending], [mine.reduce((n, x) => n + x.confirmedTeams, 0), t.org.statTeams]]
            .map(([n, l]) => (
              <div key={String(l)} className="glass rounded-[22px] p-4">
                <dd className="num font-display text-3xl font-extrabold" dir="ltr">{n}</dd>
                <dt className="text-sm text-muted">{l}</dt>
              </div>
            ))}
        </dl>

        {mine.length === 0 ? (
          <div className="glass mt-6 rounded-[30px] p-10 text-center">
            <h2 className="text-xl font-bold">{t.org.empty}</h2>
            <p className="mt-1 text-muted">{t.org.emptySub}</p>
            <Link href="/org/new" className="btn btn-neon mt-5">{t.org.newCta}</Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {mine.map((x, i) => {
              const url = tournamentUrl(x.slug);
              return (
                <article key={x.id} className="glass overflow-hidden rounded-[26px]">
                  <div className="relative h-32">
                    <Image src={x.coverUrl ?? PHOTOS.rackets} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-deep/85 to-transparent" />
                    <div className="absolute inset-x-4 bottom-3 flex items-end justify-between text-white">
                      <div>
                        <h2 className="text-xl font-bold">{x.name}</h2>
                        <p className="text-sm text-white/80">{fmtDay(x.startsAt, t.locale)}</p>
                      </div>
                      <StatusPill status={x.status} full={placesLeft(x) === 0} onDark />
                    </div>
                  </div>
                  <div className="p-4">
                    <CapacityBar value={filled(x).n} max={filled(x).c} />
                    <p className="mt-1.5 text-[13px] text-muted">{spotsText(t, x)}</p>
                    <div className="mt-3 flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 p-1.5 ps-4">
                      <code className="min-w-0 flex-1 truncate text-start font-sans text-sm font-semibold text-deep" dir="ltr">{url.replace("https://", "")}</code>
                      <ShareActions url={url} text={shareText(x, t.locale)} />
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Link href={`/org/t/${x.id}`} className="btn btn-ink btn-sm relative">
                        <Icon name="inbox" /> {t.org.requests}
                        {pend[i]! > 0 && <span className="num rounded-full bg-neon px-2 text-xs text-ink" dir="ltr">{pend[i]}</span>}
                      </Link>
                      <Link href={`/t/${x.slug}`} className="btn btn-ghost btn-sm">{t.org.openPublic}</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <ExamplesCard counts={examples} />
          <ChangePasswordForm />
          {admin && <AdminResetCard />}
        </div>
      </Container>
    </main>
  );
}
