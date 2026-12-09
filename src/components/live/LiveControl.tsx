"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  checkInAllAction, liveConfigAction, playerFlagsAction, scoreAction, startRoundAction, syncPlayersAction, undoRoundAction, walkInAction,
} from "@/app/actions/live";
import { Field } from "@/components/auth/LoginFlow";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { roundStart } from "@/lib/engine/night";
import { intlLocale } from "@/lib/region";
import { MO_PRESET, PAIR_FORMATS, type LiveConfig, type ScoreMode, type SocialFormat, type Standing } from "@/lib/engine/social";
import { byPoints, CourtCard, StandingsTable } from "./Board";

export interface LiveView {
  tournamentId: string;
  config: LiveConfig;
  configured: boolean;
  players: { id: string; name: string; rating: number; checkedIn: boolean; active: boolean }[];
  round: number;
  /** last round saved (a planned night saves them all up front) */
  planned: number;
  schedule: { id: string; round: number; court: number; a: [string, string]; b: [string, string]; scoreA: number | null; scoreB: number | null }[];
  current: { id: string; version: number; court: number; a: [string, string]; b: [string, string]; scoreA: number | null; scoreB: number | null }[];
  resting: string[];
  standings: Standing[];
}

const FORMATS: SocialFormat[] = ["americano", "mexicano", "ladder", "king", "open"];
const MODES: ScoreMode[] = ["points", "race", "timed"];
const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`;

export function LiveControl({ v }: { v: LiveView }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const id = v.tournamentId;
  const name = new Map(v.players.map(p => [p.id, p.name]));
  const names = (ids: [string, string]) => ids.map(x => name.get(x) ?? "?") as [string, string];
  const here = v.players.filter(p => p.checkedIn && p.active).length;
  const run = (f: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setErr(null);
    const r = await f();
    if (!r.ok && r.error) setErr(t.live.err[r.error as keyof typeof t.live.err] ?? t.live.err.busy);
    router.refresh();
  });
  const unfinished = v.current.some(m => m.scoreA == null || m.scoreB == null);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">{v.round ? (v.planned > 1 ? fill(t.live.ofPlanned, { n: v.round, total: v.planned }) : fill(t.live.round, { n: v.round })) : t.live.title}</h2>
            <div className="flex flex-wrap gap-2">
              {v.round > 0 && v.round === v.planned && !v.current.some(m => m.scoreA != null) && (
                <button type="button" disabled={pending} onClick={() => run(() => undoRoundAction(id))} className="btn btn-ghost btn-sm disabled:opacity-50">{t.live.undo}</button>
              )}
              {v.round === v.planned && (
                <button type="button" disabled={pending || unfinished} onClick={() => run(() => startRoundAction(id))}
                  className="btn btn-neon btn-sm disabled:opacity-50">{fill(t.live.start, { n: v.round + 1 })}</button>
              )}
            </div>
          </div>
          {err && <p role="alert" className="mb-3 rounded-2xl bg-[#fde7ea] px-4 py-3 text-sm font-semibold text-[#c42a43]">{err}</p>}
          {v.round === 0 ? (
            <p className="glass rounded-[24px] p-6 text-center text-muted">{t.live.noRounds}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {v.current.map(m => (
                <CourtCard key={m.id} t={t} court={v.config.courts[m.court] ?? String(m.court + 1)} a={names(m.a)} b={names(m.b)} scoreA={m.scoreA} scoreB={m.scoreB}>
                  <ScoreForm key={`${m.id}-${m.version}`} tournamentId={id} m={m} onError={setErr} />
                </CourtCard>
              ))}
            </div>
          )}
          {v.resting.length > 0 && (
            <p className="mt-3 rounded-2xl bg-ink/5 px-4 py-3 text-sm"><b>{t.live.resting}:</b> {v.resting.map(x => name.get(x)).join(" · ")}</p>
          )}
        </section>

        {v.planned > 1 && (
          <details className="glass rounded-[24px] p-5" open={false}>
            <summary className="cursor-pointer font-bold">{t.live.schedule}</summary>
            <ol className="mt-3 flex flex-col gap-3">
              {Array.from({ length: v.planned }, (_, i) => i + 1).map(r => (
                <li key={r} className={r === v.round ? "rounded-2xl bg-neon/15 p-3" : "p-3"}>
                  <p className="mb-1 text-sm font-bold">
                    {fill(t.live.round, { n: r })}
                    {v.config.plan && <span className="ms-2 font-semibold text-muted" dir="ltr">{new Intl.DateTimeFormat(intlLocale(t.locale), { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" }).format(roundStart(v.config.plan, r))}</span>}
                  </p>
                  <ul className="grid gap-1 text-sm sm:grid-cols-2">
                    {v.schedule.filter(m => m.round === r).map(m => (
                      <li key={m.id} className="flex gap-2">
                        <span className="text-muted">{v.config.courts[m.court] ?? m.court + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{names(m.a).join(" / ")} <span className="text-muted">vs</span> {names(m.b).join(" / ")}</span>
                        {m.scoreA != null && <b dir="ltr">{m.scoreA}–{m.scoreB}</b>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </details>
        )}

        <section>
          <h2 className="mb-3 text-xl font-bold">{t.live.standings}</h2>
          <StandingsTable t={t} rows={v.standings} byPoints={byPoints(v.config.format)} />
        </section>
      </div>

      <aside className="flex flex-col gap-4">
        <Setup id={id} cfg={v.config} open={!v.configured} />
        <section className="glass rounded-[26px] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">{t.live.players}</h2>
            <span className="text-sm font-semibold text-ok">{fill(t.live.checkedIn, { n: here })}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => run(() => syncPlayersAction(id))} className="btn btn-ghost btn-sm disabled:opacity-50">{t.live.sync}</button>
            <button type="button" disabled={pending} onClick={() => run(() => checkInAllAction(id))} className="btn btn-ghost btn-sm disabled:opacity-50">{t.live.checkInAll}</button>
          </div>
          <ul className="mt-3">
            {v.players.map(p => (
              <li key={p.id} className="flex items-center gap-2 border-b border-ink/10 py-2 last:border-0">
                <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${p.active ? "" : "text-muted line-through"}`}>{p.name}</span>
                {p.active ? (
                  <>
                    <button type="button" disabled={pending} aria-pressed={p.checkedIn} onClick={() => run(() => playerFlagsAction(id, p.id, { checkedIn: !p.checkedIn }))}
                      className={`rounded-full px-3 py-1 text-xs font-bold ${p.checkedIn ? "bg-ok-bg text-ok" : "bg-ink/5 text-muted"}`}>
                      {p.checkedIn ? t.live.here : t.live.notHere}
                    </button>
                    {p.checkedIn && (
                      <button type="button" disabled={pending} onClick={() => run(() => playerFlagsAction(id, p.id, { active: false }))}
                        className="rounded-full bg-ink/5 px-3 py-1 text-xs font-bold text-muted">{t.live.gone}</button>
                    )}
                  </>
                ) : (
                  <button type="button" disabled={pending} onClick={() => run(() => playerFlagsAction(id, p.id, { active: true }))}
                    className="rounded-full bg-ink/5 px-3 py-1 text-xs font-bold">{t.live.back}</button>
                )}
              </li>
            ))}
          </ul>
          <WalkIn id={id} />
        </section>
      </aside>
    </div>
  );
}

function ScoreForm({ tournamentId, m, onError }: { tournamentId: string; m: LiveView["current"][number]; onError: (e: string | null) => void }) {
  const t = useT();
  const router = useRouter();
  const [edit, setEdit] = useState(m.scoreA == null);
  const [a, setA] = useState(m.scoreA == null ? "" : String(m.scoreA));
  const [b, setB] = useState(m.scoreB == null ? "" : String(m.scoreB));
  const [pending, start] = useTransition();
  if (!edit) return <button type="button" onClick={() => setEdit(true)} className="mt-2 w-full text-sm font-semibold text-blue underline">{t.live.scoreEdit}</button>;
  const box = "w-full rounded-xl border-[1.5px] border-ink/10 bg-white py-2.5 text-center font-display text-2xl font-extrabold outline-none focus:border-blue";
  return (
    <form noValidate className="mt-2 flex items-center gap-2" onSubmit={e => {
      e.preventDefault();
      start(async () => {
        onError(null);
        const r = await scoreAction(tournamentId, m.id, Number(a), Number(b), m.version);
        if (r.ok) setEdit(false);
        else onError(t.live.err[r.error]);
        router.refresh();
      });
    }}>
      <input aria-label="A" inputMode="numeric" value={a} onChange={e => setA(e.target.value.replace(/\D/g, "").slice(0, 2))} className={box} dir="ltr" />
      <span className="font-bold text-muted">–</span>
      <input aria-label="B" inputMode="numeric" value={b} onChange={e => setB(e.target.value.replace(/\D/g, "").slice(0, 2))} className={box} dir="ltr" />
      <button disabled={pending || a === "" || b === ""} className="btn btn-ink btn-sm flex-none disabled:opacity-50">{pending ? "…" : t.live.scoreSave}</button>
    </form>
  );
}

function Setup({ id, cfg, open }: { id: string; cfg: LiveConfig; open: boolean }) {
  const t = useT();
  const router = useRouter();
  const [show, setShow] = useState(open);
  const [f, setF] = useState(cfg);
  const [courts, setCourts] = useState(cfg.courts.join(", "));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof LiveConfig>(k: K, val: LiveConfig[K]) => setF(x => ({ ...x, [k]: val }));

  return (
    <section className="glass rounded-[26px] p-5">
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)} className="flex w-full items-center justify-between text-start">
        <h2 className="font-bold">{t.live.setup}</h2>
        <span className="text-sm text-muted">{t.live.formats[f.format]}</span>
      </button>
      {show && (
        <form noValidate onSubmit={e => {
          e.preventDefault();
          start(async () => {
            await liveConfigAction(id, { ...f, courts: courts.split(/[,،\n]/).map(c => c.trim()).filter(Boolean) });
            setMsg(t.live.saved);
            router.refresh();
          });
        }}>
          <button type="button" onClick={() => setF(x => ({ ...x, ...MO_PRESET }))}
            className="mt-3 w-full rounded-2xl border-2 border-dashed border-blue/40 bg-blue/5 p-3 text-start">
            <b className="block text-sm text-blue">{t.live.moPreset}</b>
            <span className="text-[13px] text-muted">{t.live.moPresetSub}</span>
          </button>
          <p className="mt-4 text-sm font-semibold">{t.live.format}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[...FORMATS, ...(PAIR_FORMATS.includes(cfg.format) ? [cfg.format] : [])].map(k => <button key={k} type="button" aria-pressed={f.format === k} onClick={() => set("format", k)} className={chip(f.format === k)}>{t.live.formats[k]}</button>)}
          </div>
          <p className="mt-2 text-[13px] text-muted">{t.live.formatSub[f.format]}</p>
          <p className="mt-4 text-sm font-semibold">{t.live.scoring}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MODES.map(k => <button key={k} type="button" aria-pressed={f.scoring === k} onClick={() => set("scoring", k)} className={chip(f.scoring === k)}>{t.live.modes[k]}</button>)}
          </div>
          <p className="mt-2 text-[13px] text-muted">{t.live.modeSub[f.scoring]}</p>
          <label htmlFor="lv-target" className="mt-4 block text-sm font-semibold">{t.live.target}</label>
          <Field ltr><input id="lv-target" type="number" min={1} max={99} value={f.target} onChange={e => set("target", Number(e.target.value))}
            className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          <label htmlFor="lv-courts" className="mt-4 block text-sm font-semibold">{t.live.courts}</label>
          <Field><input id="lv-courts" value={courts} placeholder={t.live.courtsPh} onChange={e => setCourts(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          <p className="mt-4 text-sm font-semibold">{t.live.maxStreak}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map(n => <button key={n} type="button" aria-pressed={f.maxStreak === n} onClick={() => set("maxStreak", n)} className={chip(f.maxStreak === n)}>{n === 0 ? t.live.noLimit : n}</button>)}
          </div>
          {msg && <p role="status" className="mt-3 text-sm font-semibold text-ok">{msg}</p>}
          <button disabled={pending} className="btn btn-neon mt-4 w-full disabled:opacity-50">{pending ? "…" : t.live.save}</button>
        </form>
      )}
    </section>
  );
}

function WalkIn({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [rating, setRating] = useState("3");
  const [pending, start] = useTransition();
  return (
    <form noValidate className="mt-4 border-t border-ink/10 pt-3" onSubmit={e => {
      e.preventDefault();
      start(async () => {
        const r = await walkInAction(id, name, Number(rating));
        if (r.ok) setName("");
        router.refresh();
      });
    }}>
      <b className="block text-sm">{t.live.walkIn}</b>
      <div className="mt-1 flex gap-2">
        <div className="flex-1"><Field><input aria-label={t.live.walkInName} placeholder={t.live.walkInName} value={name} maxLength={40}
          onChange={e => setName(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field></div>
        <div className="w-20"><Field ltr><input aria-label={t.live.walkInLevel} type="number" min={0} max={7} step={0.1} value={rating}
          onChange={e => setRating(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field></div>
      </div>
      <button disabled={pending || name.trim().length < 2} className="btn btn-ink btn-sm mt-2 w-full disabled:opacity-50">{t.live.add}</button>
    </form>
  );
}
