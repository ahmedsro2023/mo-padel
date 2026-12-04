"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { makeDrawAction, publishDrawAction, resultAction } from "@/app/actions/draw";
import { Field } from "@/components/auth/LoginFlow";
import { Ltr } from "@/components/ui";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import type { DrawFormat, DrawOptions } from "@/lib/engine/draw";
import type { StandingRow } from "@/lib/engine/standings";
import { Bracket, GroupTables, isPool, MatchCard, type VMatch } from "./DrawView";
import { WorldBracket } from "./WorldBracket";

export interface DrawControlData {
  tournamentId: string;
  matchFormat: "oneSet" | "bo3";
  teams: { id: string; name: string; rating: number }[];
  options: DrawOptions;
  courts: string[];
  matches: VMatch[];
  tables: StandingRow[][];
  groupNames: string[];
  published: boolean;
  started: boolean;
  /** sign-up still taking teams (publishing closes it) */
  signupOpen?: boolean;
  /** teams counted by number only: no names, so not in the draw */
  offlineTeams?: number;
  /** sign-ups still waiting for the organizer */
  pending?: number;
}

const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`;

export function DrawControl({ d }: { d: DrawControlData }) {
  const t = useT();
  const router = useRouter();
  const names = new Map(d.teams.map(x => [x.id, x.name]));
  const name = (id: string) => names.get(id) ?? "?";
  const [setup, setSetup] = useState(d.matches.length === 0);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const pool = d.matches.filter(isPool);
  const ko = d.matches.filter(m => !isPool(m));
  // confirmed teams that joined after this draw was made: publishing now would leave them out
  const inDraw = new Set(d.matches.flatMap(m => [m.teamA, m.teamB]).filter(Boolean));
  const missing = d.matches.length && !d.published ? d.teams.filter(x => !inDraw.has(x.id)) : [];
  const card = (m: VMatch) => (
    <MatchCard key={m.id} t={t} m={m} name={name} groupNames={d.groupNames}>
      {d.published && m.teamA && m.teamB && <ResultForm key={`${m.id}-${m.version}`} d={d} m={m} name={name} onError={setErr} />}
    </MatchCard>
  );

  return (
    <div className="flex flex-col gap-6">
      {err && <p role="alert" className="rounded-2xl bg-[#fde7ea] px-4 py-3 text-sm font-semibold text-[#c42a43]">{err}</p>}

      {!d.published && (d.signupOpen || !!d.offlineTeams || !!d.pending) && (
        <ul className="flex flex-col gap-1.5 rounded-[22px] border border-white/10 bg-white/[.05] px-4 py-3.5 text-sm">
          {d.signupOpen && <li className="flex gap-2"><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-neon" /> {t.draw.signupOpen}</li>}
          {!!d.pending && <li className="flex gap-2"><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-neon" /> {fill(t.draw.pendingLeft, { n: d.pending })}</li>}
          {!!d.offlineTeams && <li className="flex gap-2"><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-neon" /> {fill(t.draw.offlineLeft, { n: d.offlineTeams })}</li>}
        </ul>
      )}
      {missing.length > 0 && (
        <p role="alert" className="rounded-[22px] bg-[#c42a43] px-4 py-3.5 text-sm font-semibold text-white">
          {fill(t.draw.newTeams, { n: missing.length, names: missing.map(x => x.name).join("، ") })}
        </p>
      )}

      {d.matches.length > 0 && (
        <div className={`flex flex-wrap items-center gap-3 rounded-[22px] px-4 py-3.5 ${d.published ? "bg-ok-bg text-[#0b5a30]" : "bg-neon/30"}`}>
          <p className="flex-1 text-sm font-semibold">{d.published ? t.draw.published : t.draw.preview}</p>
          {!d.published && (
            <button type="button" disabled={pending || missing.length > 0} className="btn btn-ink btn-sm disabled:opacity-50"
              onClick={() => start(async () => { await publishDrawAction(d.tournamentId); router.refresh(); })}>{t.draw.publish}</button>
          )}
          {!d.started && !setup && <button type="button" onClick={() => setSetup(true)} className="btn btn-ghost btn-sm">{t.draw.remake}</button>}
        </div>
      )}

      {setup && !d.started && <Setup d={d} onDone={() => setSetup(false)} />}
      {d.started && setup && <p className="text-sm text-muted">{t.draw.started}</p>}

      {d.tables.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{d.options.format === "league" ? t.draw.league : t.draw.stages.group}</h2>
          <GroupTables t={t} tables={d.tables} groupNames={d.groupNames} name={name} qualify={d.options.format === "league" ? (d.options.playoff ? 4 : 0) : d.options.qualify} />
        </section>
      )}
      {pool.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.draw.fixtures}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{pool.map(card)}</div>
        </section>
      )}
      {ko.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.draw.bracket}</h2>
          <WorldBracket t={t} matches={ko} name={name} groupNames={d.groupNames} />
          <h3 className="mt-6 mb-3 text-base font-bold">{t.draw.koResults}</h3>
          <Bracket t={t} matches={ko} name={name} groupNames={d.groupNames} render={card} />
        </section>
      )}
    </div>
  );
}

function Setup({ d, onDone }: { d: DrawControlData; onDone: () => void }) {
  const t = useT();
  const router = useRouter();
  const [order, setOrder] = useState(d.teams.map(x => x.id));
  const [o, setO] = useState(d.options);
  const [courts, setCourts] = useState(d.courts.join(", "));
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const names = new Map(d.teams.map(x => [x.id, x]));
  const move = (i: number, by: number) => setOrder(xs => {
    const j = i + by;
    if (j < 0 || j >= xs.length) return xs;
    const c = [...xs]; [c[i], c[j]] = [c[j]!, c[i]!]; return c;
  });
  const set = <K extends keyof DrawOptions>(k: K, v: DrawOptions[K]) => setO(x => ({ ...x, [k]: v }));
  if (d.teams.length < 2) return <p className="glass rounded-[24px] p-6 text-center text-muted">{t.draw.noTeams}</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
      <section className="glass rounded-[26px] p-5">
        <h2 className="font-bold">{t.draw.seeds}</h2>
        <p className="mt-1 text-[13px] text-muted">{t.draw.seedsSub}</p>
        <ol className="mt-3">
          {order.map((id, i) => (
            <li key={id} className="flex items-center gap-2 border-b border-ink/10 py-2 last:border-0">
              <b className="w-7 text-center"><Ltr>{i + 1}</Ltr></b>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{names.get(id)?.name}</span>
              <span className="text-xs text-muted"><Ltr>{names.get(id)?.rating.toFixed(1)}</Ltr></span>
              <button type="button" aria-label={t.draw.up} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-8 place-items-center rounded-full bg-ink/5 disabled:opacity-30">↑</button>
              <button type="button" aria-label={t.draw.down} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="grid size-8 place-items-center rounded-full bg-ink/5 disabled:opacity-30">↓</button>
            </li>
          ))}
        </ol>
      </section>

      <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
        e.preventDefault();
        setErr(null);
        start(async () => {
          const r = await makeDrawAction(d.tournamentId, order, o, courts.split(/[,،\n]/).map(c => c.trim()).filter(Boolean));
          if (!r.ok) { setErr(r.error === "started" ? t.draw.started : t.draw.noTeams); return; }
          onDone();
          router.refresh();
        });
      }}>
        <h2 className="font-bold">{t.draw.settings}</h2>
        <p className="mt-3 text-sm font-semibold">{t.draw.format}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["groups_knockout", "knockout", "league"] as DrawFormat[]).map(k => (
            <button key={k} type="button" aria-pressed={o.format === k} onClick={() => set("format", k)} className={chip(o.format === k)}>{t.format[k]}</button>
          ))}
        </div>
        {o.format === "groups_knockout" && <>
          <p className="mt-4 text-sm font-semibold">{t.draw.groups}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[2, 3, 4, 6, 8].filter(n => n * 2 <= order.length).map(n => <button key={n} type="button" aria-pressed={o.groups === n} onClick={() => set("groups", n)} className={chip(o.groups === n)}>{n}</button>)}
          </div>
          <p className="mt-4 text-sm font-semibold">{t.draw.qualify}</p>
          <div className="mt-2 flex gap-2">
            {([1, 2] as const).map(n => <button key={n} type="button" aria-pressed={o.qualify === n} onClick={() => set("qualify", n)} className={chip(o.qualify === n)}>{n}</button>)}
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-2xl bg-ink/5 p-3.5 text-sm">
            <input type="checkbox" checked={o.fillBest} onChange={e => set("fillBest", e.target.checked)} className="mt-0.5 size-5 accent-blue" />
            {t.draw.fillBest}
          </label>
        </>}
        {o.format === "league" && (
          <label className="mt-4 flex items-start gap-3 rounded-2xl bg-ink/5 p-3.5 text-sm">
            <input type="checkbox" checked={o.playoff} onChange={e => set("playoff", e.target.checked)} className="mt-0.5 size-5 accent-blue" />
            {t.draw.playoff}
          </label>
        )}
        <label htmlFor="dr-slot" className="mt-4 block text-sm font-semibold">{t.draw.slot}</label>
        <Field ltr><input id="dr-slot" type="number" min={10} max={240} step={5} value={o.slotMinutes} onChange={e => set("slotMinutes", Number(e.target.value))}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        <label htmlFor="dr-courts" className="mt-4 block text-sm font-semibold">{t.draw.courts}</label>
        <Field><input id="dr-courts" value={courts} placeholder={t.draw.courtsPh} onChange={e => setCourts(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        {err && <p role="alert" className="mt-3 text-sm font-semibold text-[#c42a43]">{err}</p>}
        <button disabled={pending} className="btn btn-neon mt-5 w-full disabled:opacity-50">{pending ? "…" : d.matches.length ? t.draw.remake : t.draw.make}</button>
      </form>
    </div>
  );
}

function ResultForm({ d, m, name, onError }: { d: DrawControlData; m: VMatch; name: (id: string) => string; onError: (e: string | null) => void }) {
  const t = useT();
  const router = useRouter();
  const rows = d.matchFormat === "bo3" ? 3 : 1;
  const [edit, setEdit] = useState(false);
  const [sets, setSets] = useState<[string, string][]>(Array.from({ length: rows }, (_, i) => [String(m.sets?.[i]?.a ?? ""), String(m.sets?.[i]?.b ?? "")]));
  const [pending, start] = useTransition();
  if (!edit) {
    return <button type="button" onClick={() => setEdit(true)} className="mt-1.5 w-full text-sm font-semibold text-blue underline">{m.winner ? t.draw.edit : t.draw.result}</button>;
  }
  const send = (input: Parameters<typeof resultAction>[2]) => start(async () => {
    onError(null);
    let r = await resultAction(d.tournamentId, m.id, input, m.version);
    if (!r.ok && r.error === "affects") {
      if (!window.confirm(fill(t.draw.affects, { n: r.count ?? 0 }))) return;
      r = await resultAction(d.tournamentId, m.id, input, m.version, true);
    }
    if (r.ok) setEdit(false);
    else onError(t.draw.err[r.error]);
    router.refresh();
  });
  const box = "w-12 rounded-lg border-[1.5px] border-ink/10 bg-white py-1.5 text-center font-display text-lg font-extrabold outline-none focus:border-blue";
  return (
    <form noValidate className="mt-2" onSubmit={e => {
      e.preventDefault();
      const filledSets = sets.filter(([a, b]) => a !== "" && b !== "").map(([a, b]) => ({ a: Number(a), b: Number(b) }));
      send({ type: "played", sets: filledSets });
    }}>
      {sets.map(([a, b], i) => (
        <div key={i} className="mt-1 flex items-center gap-2 text-xs">
          <span className="w-20 text-muted">{i === 2 ? t.draw.tiebreak : fill(t.draw.set, { n: i + 1 })}</span>
          <input aria-label={`A ${i + 1}`} inputMode="numeric" dir="ltr" value={a} className={box}
            onChange={e => setSets(xs => xs.map((x, j) => (j === i ? [e.target.value.replace(/\D/g, "").slice(0, 2), x[1]] : x)))} />
          <span>–</span>
          <input aria-label={`B ${i + 1}`} inputMode="numeric" dir="ltr" value={b} className={box}
            onChange={e => setSets(xs => xs.map((x, j) => (j === i ? [x[0], e.target.value.replace(/\D/g, "").slice(0, 2)] : x)))} />
        </div>
      ))}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button disabled={pending} className="btn btn-ink btn-sm disabled:opacity-50">{pending ? "…" : t.draw.save}</button>
        <button type="button" disabled={pending} onClick={() => send({ type: "walkover", winner: "a" })} className="btn btn-ghost btn-sm text-xs">{fill(t.draw.woFor, { name: name(m.teamA!).split(" / ")[0]! })}</button>
        <button type="button" disabled={pending} onClick={() => send({ type: "walkover", winner: "b" })} className="btn btn-ghost btn-sm text-xs">{fill(t.draw.woFor, { name: name(m.teamB!).split(" / ")[0]! })}</button>
      </div>
    </form>
  );
}
