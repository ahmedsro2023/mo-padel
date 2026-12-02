import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { fmtDay, fmtTime, r1 } from "@/components/format";
import { ShareActions } from "@/components/ShareActions";
import { CapacityBar, Icon, Ltr, StatusPill } from "@/components/ui";
import { t } from "@/i18n";
import { findBySlug, listTeams } from "@/lib/data/tournaments";
import { placesLeft, type TournamentView } from "@/lib/data/types";
import { levelGroup } from "@/lib/levels";
import { shareText, tournamentUrl } from "@/lib/links/share";

type Params = { params: Promise<{ slug: string }> };

async function load(slug: string): Promise<TournamentView> {
  const r = await findBySlug(slug);
  if (r.kind === "moved") permanentRedirect(`/t/${r.slug}`);
  if (r.kind === "missing") notFound();
  return r.tournament;
}

/** This is what WhatsApp shows when the link is pasted. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = await findBySlug((await params).slug);
  if (r.kind !== "found") return {};
  const x = r.tournament;
  const left = placesLeft(x);
  const description = `${fmtDay(x.startsAt)} · ${x.venue} · ${t.t.level} ${r1(x.levelMin)}–${r1(x.levelMax)} · ${
    left > 0 ? `${left} ${t.t.placesLeft}` : t.status.full}`;
  return {
    title: x.name,
    description,
    alternates: { canonical: `/t/${x.slug}` },
    openGraph: { title: x.name, description, url: `/t/${x.slug}`, type: "website", locale: "ar_EG" },
  };
}

export default async function TournamentPage({ params }: Params) {
  const x = await load((await params).slug);
  const teams = await listTeams(x.id);
  const left = placesLeft(x);
  const url = tournamentUrl(x.slug);
  const text = shareText({ ...x, confirmedTeams: x.confirmedTeams });

  const details: [string, React.ReactNode][] = [
    [t.t.format, t.format[x.format]],
    [t.t.match, t.matchFormat[x.matchFormat]],
    [t.t.teamCap, x.teamCap ? <Ltr>{r1(x.teamCap)}</Ltr> : t.t.none],
    [t.t.prize, x.prize ?? t.t.tba],
    [t.t.link, <Ltr key="l">{url.replace("https://", "")}</Ltr>],
  ];

  return (
    <main>
      <div className="mb-3 flex items-center justify-between">
        <Link href="/" aria-label={t.back} className="btn-ghost grid size-11 place-items-center rounded-full">
          <Icon name="back" className="size-5 rotate-180" />
        </Link>
        <ShareActions variant="icons" url={url} text={text} title={x.name} />
      </div>

      <section className="glass-blue rounded-[30px] px-5 pt-5 pb-5">
        <span className="ball" aria-hidden="true" />
        <StatusPill status={x.status} full={left === 0} onBlue />
        <h1 className="mt-3.5 text-3xl font-extrabold">{x.name}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-2.5">
          <Fact label={t.t.when}>{fmtDay(x.startsAt)}<br /><small className="opacity-75"><Ltr>{fmtTime(x.startsAt)}</Ltr></small></Fact>
          <Fact label={t.t.where}>{x.venue}</Fact>
          <Fact label={t.t.level}>
            <Ltr>{r1(x.levelMin)} – {r1(x.levelMax)}</Ltr><br />
            <small className="opacity-75">{t.levels[levelGroup(x.levelMin)]!.name}</small>
          </Fact>
          <Fact label={t.t.teams}>
            <Ltr>{x.confirmedTeams} / {x.capacity}</Ltr>
            <div className="mt-1.5"><CapacityBar value={x.confirmedTeams} max={x.capacity} onBlue /></div>
          </Fact>
        </dl>
      </section>

      {x.status === "closed" && x.champion && (
        <section className="glass mt-5 rounded-[22px] p-4 text-center">
          <Icon name="trophy" className="mx-auto size-8 text-blue" />
          <h2 className="mt-1 text-xl font-bold">{t.t.champion}</h2>
          <p className="font-bold">{x.champion}</p>
        </section>
      )}

      {teams.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-xl font-bold">{t.t.teams}</h2>
          <ul className="glass rounded-[22px] px-4 py-1">
            {teams.map(tm => (
              <li key={tm.id} className="flex items-center gap-3 border-b border-ink/10 py-3 last:border-0">
                <div className="min-w-0 flex-1 text-sm">
                  <p><b>{tm.right.name}</b> <span className="text-xs font-bold text-muted">{t.sides.right} <Ltr>{r1(tm.right.rating)}</Ltr></span></p>
                  <p><b>{tm.left.name}</b> <span className="text-xs font-bold text-muted">{t.sides.left} <Ltr>{r1(tm.left.rating)}</Ltr></span></p>
                </div>
                <span className="num rounded-full bg-ok-bg px-2.5 py-0.5 text-xs font-bold text-ok">
                  <Ltr>{r1(tm.right.rating + tm.left.rating)}</Ltr>
                </span>
              </li>
            ))}
            {x.confirmedTeams > teams.length && (
              <li className="py-3 text-center text-sm text-muted">+<Ltr>{x.confirmedTeams - teams.length}</Ltr></li>
            )}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-3 text-xl font-bold">{t.t.details}</h2>
        <dl className="glass rounded-[22px] px-4 py-1">
          {details.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-ink/10 py-3 last:border-0">
              <dt className="text-muted">{k}</dt>
              <dd className="text-end font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        {x.status === "open" && <p className="mt-3 text-center text-[13px] text-muted">{t.t.applySoon}</p>}
      </section>

      <ShareActions variant="bar" url={url} text={text} title={x.name} placesLeft={x.status === "open" ? left : undefined} />
    </main>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[18px] border border-white/20 bg-white/10 px-3 py-2.5">
      <dt className="text-xs opacity-75">{label}</dt>
      <dd className="text-[15px] font-bold">{children}</dd>
    </div>
  );
}
