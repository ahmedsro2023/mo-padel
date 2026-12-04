import type { Metadata } from "next";
import { filled, spotsText } from "@/components/spots";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fmtDay, fmtTime, r1 } from "@/components/format";
import { ChannelForm, RequestCard } from "@/components/org/ManageClient";
import { EventTools } from "@/components/org/EventTools";
import { ShareActions } from "@/components/ShareActions";
import {CapacityBar, Container, Icon, Ltr } from "@/components/ui";
import { StatusPill } from "@/components/StatusPill";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { coverOf, PHOTOS } from "@/lib/data/photos";
import { channelsOf, findById, listRequests, listTeams, seriesOf } from "@/lib/data/tournaments";
import { placesLeft } from "@/lib/data/types";
import { channelUrl, playerMessage, shareText, shortUrl, tournamentUrl, whatsappShareUrl } from "@/lib/links/share";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.org.manage, robots: { index: false } };
}

export default async function ManagePage({ params, searchParams }: Props) {
  const t = await getT();
  const org = await currentOrganizer();
  const { id } = await params;
  if (!org) redirect(`/login?next=/org/t/${id}`);
  const x = await findById(id);
  if (!x) notFound();
  if (x.organizerId !== org.player.id && !(await isAdmin(await getDb(), org.player.id))) return <Container className="mt-10"><p className="glass rounded-[26px] p-8 text-center">{t.org.notYours}</p></Container>;
  const created = (await searchParams).created === "1";
  const [requests, teams] = await Promise.all([listRequests(x.id), listTeams(x.id)]);
  const pending = requests.filter(r => r.status === "pending");
  const decided = requests.filter(r => r.status !== "pending");
  const url = tournamentUrl(x.slug);
  const text = shareText(x, t.locale);
  const [channels, series] = await Promise.all([channelsOf(x.id), seriesOf(x.seriesId, true)]);

  return (
    <main>
      <Container className="mt-4">
        <Link href="/org" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.org.dashTitle}</Link>
      </Container>

      <Container className="mt-3 grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {/* link ready */}
          <section className="relative overflow-hidden rounded-[32px] text-white">
            <Image src={coverOf(x.coverUrl)} alt="" fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(160deg,rgb(22_56_232/0.75),rgb(10_26_92/0.97))]" />
            <div className="relative p-6 md:p-8">
              <div className="flex items-center justify-between gap-2">
                <StatusPill status={x.status} full={placesLeft(x) === 0} onDark />
                {created && <span className="rounded-full bg-neon px-3 py-1 text-xs font-extrabold text-ink">{t.org.readyTitle}</span>}
              </div>
              <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">{x.name}{x.category && <span className="text-neon"> · {x.category}</span>}</h1>
              <p className="mt-1 text-white/80">{fmtDay(x.startsAt, t.locale)} · <Ltr>{fmtTime(x.startsAt, t.locale)}</Ltr> · {x.venue}</p>
              {created && <p className="mt-3 max-w-lg text-sm text-white/85">{t.org.readySub}</p>}
              <p className="mt-5 rounded-2xl border border-white/25 bg-white/10 p-4 text-start text-lg font-bold break-all" dir="ltr">
                mopadel.app/t/<span className="text-neon">{x.slug}</span>
              </p>
              <p className="mt-2 text-xs text-white/70">{t.org.shortLink}: <Ltr>{shortUrl(x.shortCode).replace("https://", "")}</Ltr></p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" className="btn btn-neon flex-1 sm:flex-none"><Icon name="wa" /> {t.share.whatsapp}</a>
                <ShareActions url={url} text={text} dark copyOnly />
                <Link href={`/t/${x.slug}`} className="btn border border-white/30 bg-white/10 btn-sm text-white">{t.org.openPublic}</Link>
                <Link href={`/org/t/${x.id}/edit`} className="btn border border-white/30 bg-white/10 btn-sm text-white">{t.admin.editTournament}</Link>
                {x.playType === "social" && <Link href={`/org/t/${x.id}/live`} className="btn btn-neon btn-sm"><Icon name="ball" /> {t.live.open}</Link>}
                {x.playType !== "social" && <Link href={`/org/t/${x.id}/draw`} className="btn btn-neon btn-sm"><Icon name="trophy" /> {t.draw.open}</Link>}
                <Link href={`/org/t/${x.id}/report`} className="btn border border-white/30 bg-white/10 btn-sm text-white">{t.report.open}</Link>
              </div>
            </div>
          </section>

          {/* requests */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
              {t.org.tabRequests} {pending.length > 0 && <span className="num rounded-full bg-neon px-2.5 text-sm" dir="ltr">{pending.length}</span>}
            </h2>
            {pending.length === 0 ? (
              <div className="glass rounded-[26px] p-8 text-center">
                <b>{t.org.noRequests}</b>
                <p className="mt-1 text-sm text-muted">{t.org.noRequestsSub}</p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {pending.map(r => <RequestCard key={r.entryId} tournamentId={x.id} request={r} waText={playerMessage(x, r.player.name, t.locale, t.tpl.approvedText)} />)}
              </div>
            )}
            {decided.length > 0 && (
              <ul className="glass mt-3 rounded-[22px] px-4 py-1 text-sm">
                {decided.map(r => (
                  <li key={r.entryId} className="flex justify-between border-b border-ink/10 py-2.5 last:border-0">
                    <span>{r.player.name} <span className="text-muted"><Ltr>{r1(r.player.rating)}</Ltr></span></span>
                    <span className={r.status === "approved" ? "font-bold text-ok" : "font-bold text-[#c42a43]"}>
                      {r.status === "approved" ? t.org.approved : t.org.rejected}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* teams */}
          <section>
            <h2 className="mb-3 text-xl font-bold">{t.org.tabTeams}</h2>
            <div className="glass rounded-[26px] p-4">
              <CapacityBar value={filled(x).n} max={filled(x).c} />
              <p className="mt-1.5 text-sm text-muted">{spotsText(t, x)}</p>
              {teams.length === 0 ? <p className="mt-3 text-sm text-muted">{t.org.noTeams}</p> : (
                <ul className="mt-2 grid sm:grid-cols-2 sm:gap-x-6">
                  {teams.map(tm => (
                    <li key={tm.id} className="flex items-center justify-between border-b border-ink/10 py-2.5 text-sm">
                      <span><b>{tm.right.name}</b> / <b>{tm.left.name}</b></span>
                      <span className="num rounded-full bg-ok-bg px-2 text-xs font-bold text-ok"><Ltr>{r1(tm.right.rating + tm.left.rating)}</Ltr></span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* sidebar: share tools */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          {series.length > 1 && (
            <section className="glass rounded-[26px] p-5">
              <h2 className="font-bold">{t.ev.categories}</h2>
              <ul className="mt-2">
                {series.map(c => (
                  <li key={c.id} className="border-b border-ink/10 last:border-0">
                    <Link href={`/org/t/${c.id}`} aria-current={c.id === x.id ? "page" : undefined}
                      className={`flex items-center justify-between py-2.5 text-sm ${c.id === x.id ? "font-bold text-blue" : ""}`}>
                      <span>{c.category ?? c.name}</span><Ltr>{fmtTime(c.startsAt, t.locale)}</Ltr>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <EventTools id={x.id} draft={x.status === "draft"} />
          <section className="glass rounded-[26px] p-5">
            <h2 className="font-bold">{t.org.waMsg}</h2>
            <p className="mt-2 rounded-2xl bg-white p-3.5 text-sm leading-relaxed whitespace-pre-line">{text}</p>
            <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" className="btn btn-ink btn-sm mt-3 w-full"><Icon name="wa" /> {t.share.whatsapp}</a>
          </section>
          <section className="glass rounded-[26px] p-5">
            <h2 className="font-bold">{t.org.channels}</h2>
            <p className="mt-1 text-[13px] text-muted">{t.org.channelsSub}</p>
            <ul className="mt-2">
              {channels.map(c => {
                const cu = channelUrl(x.slug, c.key);
                return (
                  <li key={c.key} className="flex items-center gap-2 border-b border-ink/10 py-2">
                    <div className="min-w-0 flex-1">
                      <b className="block text-sm">{c.label}</b>
                      <code className="block truncate text-start font-sans text-xs text-muted" dir="ltr">{cu.replace("https://", "")}</code>
                    </div>
                    <ShareActions url={cu} text={shareText({ ...x, channel: c.key }, t.locale)} />
                  </li>
                );
              })}
            </ul>
            <ChannelForm tournamentId={x.id} />
          </section>
        </aside>
      </Container>
    </main>
  );
}
