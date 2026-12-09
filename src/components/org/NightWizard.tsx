"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { generateNightAction, type NightError } from "@/app/actions/generate";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import type { Venue } from "@/lib/data/venues";
import { capacity, parsePlayerLine, planNight, PLANNED_FORMATS, roundStart } from "@/lib/engine/night";
import { PAIR_FORMATS, parseConfig, type Balance } from "@/lib/engine/social";
import { intlLocale, UTC_OFFSET } from "@/lib/region";
import { Field } from "../auth/LoginFlow";
import { Icon } from "../ui";
import { label, Seg, soft } from "./FormKit";

type Kind = "americano" | "fixed" | "king" | "mexicano" | "league" | "groups";
const KINDS: Kind[] = ["americano", "fixed", "king", "mexicano", "league", "groups"];
const LEVELS = [1.5, 2.5, 3, 3.5, 4.5, 5.5];
const CATEGORIES = ["social", "mixed", "men", "ladies", "juniors"] as const;

interface Row { key: string; name: string; rating: number | null; playerId: string | null }
export interface RosterPlayer { id: string; name: string; rating: number }

const pad = (n: number) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const mins = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };
/** a repeatable random sequence, so the preview and "shuffle again" are stable until asked */
const seeded = (seed: number) => { let x = seed || 1; return () => ((x = (x * 9301 + 49297) % 233280) / 233280); };
const input = "min-w-0 flex-1 bg-transparent py-3 outline-none";

/**
 * Build a social night in four steps — event and courts, players, format and rules, review — with the
 * capacity panel beside it counting rounds, matches and matches per player as the organizer types.
 */
export function NightWizard({ venues, roster, organiser }: { venues: Venue[]; roster: RosterPlayer[]; organiser: string }) {
  const t = useT();
  const g = t.gen;
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // 1. event & courts
  const [name, setName] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("social");
  const [venueId, setVenueId] = useState(venues[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [from, setFrom] = useState("21:00");
  const [to, setTo] = useState("00:00");
  const [matchMin, setMatchMin] = useState(15);
  const [gapMin, setGapMin] = useState(2);
  const [courts, setCourts] = useState(4);
  const [description, setDescription] = useState("");

  // 2. players
  const [rows, setRows] = useState<Row[]>([]);
  const [paste, setPaste] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [dbOpen, setDbOpen] = useState(false);
  const [q, setQ] = useState("");

  // 3. format & rules
  const [kind, setKind] = useState<Kind>("americano");
  const [balance, setBalance] = useState<Balance>("mixed");
  const [rounds, setRounds] = useState<number | null>(null);
  const [target, setTarget] = useState(4);
  const [pairMode, setPairMode] = useState<"order" | "balance" | "shuffle">("order");
  const [seed, setSeed] = useState(7);

  const pairsOn = kind !== "groups" && PAIR_FORMATS.includes(kind);
  const cap = capacity({ players: rows.length, courts, startMin: mins(from), endMin: mins(to), matchMin, gapMin, rounds, pairs: pairsOn });

  const pairs = useMemo((): [number, number][] => {
    const idx = rows.map((_, i) => i);
    const r = (i: number) => rows[i]!.rating ?? 3;
    let order = idx;
    if (pairMode === "balance") {
      const s = [...idx].sort((a, b) => r(b) - r(a));
      order = [];
      while (s.length > 1) order.push(s.shift()!, s.pop()!);
      order.push(...s);
    } else if (pairMode === "shuffle") {
      const rnd = seeded(seed + 101);
      order = [...idx];
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
    }
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < order.length; i += 2) out.push([order[i]!, order[i + 1]!]);
    return out;
  }, [rows, pairMode, seed]);
  const paired = new Set(pairs.flat());
  const unpaired = pairsOn ? rows.find((_, i) => !paired.has(i)) : undefined;

  const plan = useMemo(() => {
    if (kind === "groups" || rows.length < 4 || !cap.rounds) return [];
    const cfg = parseConfig({
      format: kind, scoring: "race", target, courts: Array.from({ length: courts }, (_, i) => String(i + 1)), balance,
      pairs: pairs.map(([a, b]) => [String(a), String(b)]),
    });
    const players = rows.map((p, i) => ({ id: String(i), name: p.name, rating: p.rating ?? 3 }));
    return planNight(cfg, players, cap.rounds, seeded(seed));
  }, [kind, rows, cap.rounds, target, courts, balance, pairs, seed]);

  const startsAt = `${date}T${from}:00${UTC_OFFSET}`;
  const time = (n: number) => new Intl.DateTimeFormat(intlLocale(t.locale), { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })
    .format(roundStart({ start: startsAt, matchMin, gapMin, rounds: cap.rounds }, n));

  const addRows = (list: Omit<Row, "key">[]) => {
    const have = new Set(rows.map(r => r.playerId ?? r.name.toLowerCase()));
    const fresh = list.filter(r => { const k = r.playerId ?? r.name.toLowerCase(); if (have.has(k)) return false; have.add(k); return true; });
    setRows(rs => [...rs, ...fresh.map(r => ({ ...r, key: crypto.randomUUID() }))]);
    setNote([fresh.length ? fill(g.added, { n: fresh.length }) : null, list.length > fresh.length ? fill(g.skipped, { n: list.length - fresh.length }) : null].filter(Boolean).join(" · ") || null);
  };
  const setRow = (key: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)));

  const problem = (s: number): NightError | null => {
    if (s === 0) {
      if (name.trim().length < 3) return "name";
      if (!venueId) return "venue";
      if (!date || !from || !to || matchMin < 5 || courts < 1) return "time";
    }
    if (s === 1 && rows.length < 4) return "players";
    if (s === 2) {
      if (pairsOn && pairs.length < 2) return "pairs";
      if (kind !== "groups" && !plan.length) return "nothing";
    }
    return null;
  };
  const go = (s: number) => {
    setError(null);
    for (let i = 0; i < s; i++) { const p = problem(i); if (p) { setStep(i); setError(g.err[p]); return; } }
    setStep(s);
    setReached(r => Math.max(r, s));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const submit = () => {
    if (kind === "groups") return;
    for (let i = 0; i < 3; i++) { const p = problem(i); if (p) { setStep(i); setError(g.err[p]); return; } }
    setError(null);
    start(async () => {
      const r = await generateNightAction({
        name, category: g.categories[category], venueId, date, start: from, end: to, matchMin, gapMin, courts, description,
        players: rows.map(p => ({ name: p.name, rating: p.rating ?? 3, playerId: p.playerId })),
        format: kind, balance, rounds: cap.rounds, target, pairs: pairsOn ? pairs : [],
        matches: plan.map(m => ({ round: m.round, court: m.court, a: [+m.a[0], +m.a[1]], b: [+m.b[0], +m.b[1]] })),
      });
      if (r && !r.ok) setError(g.err[r.error]);
    });
  };

  const levelSelect = (r: Row) => (
    <select aria-label={g.setLevel} value={r.rating == null ? "" : String(r.rating)} onChange={e => setRow(r.key, { rating: e.target.value === "" ? null : Number(e.target.value) })}
      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold outline-none ${r.rating == null ? "border-neon/60 bg-neon/10 text-neon" : "border-white/15 bg-[#061638]"}`}>
      <option value="">{g.setLevel}</option>
      {[...new Set([...LEVELS, ...(r.rating != null ? [r.rating] : [])])].sort((a, b) => a - b).map(v => (
        <option key={v} value={String(v)}>{LEVELS.includes(v) ? `${g.levelNames[LEVELS.indexOf(v)]} · ${v.toFixed(1)}` : v.toFixed(1)}</option>
      ))}
    </select>
  );

  const card = "rounded-[24px] border border-white/10 bg-[#0b2150] p-5 md:p-6";
  const stepNames = [g.steps.event, g.steps.players, g.steps.format, g.steps.review];
  const picked = new Set(rows.map(r => r.playerId).filter(Boolean));
  const found = roster.filter(p => !picked.has(p.id) && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))).slice(0, 40);
  const live = kind !== "groups" && !PLANNED_FORMATS.includes(kind);
  const nRounds = Math.max(0, ...plan.map(m => m.round));

  return (
    <div>
      <h1 className="font-display text-3xl font-bold md:text-4xl">{g.title}</h1>
      <ol className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {stepNames.map((s, i) => {
          const done = i < step || (i <= reached && i !== step && !problem(i));
          return (
            <li key={s} className="flex-none">
              <button type="button" onClick={() => (i <= reached ? go(i) : undefined)} disabled={i > reached} aria-current={i === step ? "step" : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                  i === step ? "border-neon bg-neon text-ink" : done ? "border-neon/40 bg-neon/10 text-white" : "border-white/12 bg-white/[.04] text-white/60"}`}>
                <span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${i === step ? "bg-ink text-neon" : "bg-white/10"}`}>
                  {done && i !== step ? <Icon name="check" className="size-3.5" /> : <span className="num">{i + 1}</span>}
                </span>
                {s}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {error && <p role="alert" className="rounded-2xl border border-[#ff8095]/40 bg-[#ff8095]/10 px-4 py-3 text-sm font-semibold text-[#ffb3c0]">{error}</p>}

          {step === 0 && (
            <section className={card}>
              <label htmlFor="gName" className={label}>{g.name}</label>
              <Field><input id="gName" autoFocus maxLength={80} placeholder={g.namePh} value={name} onChange={e => setName(e.target.value)} className={input} /></Field>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="gCat" className={label}>{g.category}</label>
                  <Field><select id="gCat" value={category} onChange={e => setCategory(e.target.value as typeof category)} className={`${input} bg-[#0b2150]`}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{g.categories[c]}</option>)}
                  </select></Field>
                </div>
                <div>
                  <label htmlFor="gVenue" className={label}>{g.venue}</label>
                  {venues.length ? (
                    <Field><select id="gVenue" value={venueId} onChange={e => setVenueId(e.target.value)} className={`${input} bg-[#0b2150]`}>
                      {venues.map(v => <option key={v.id} value={v.id}>{v.name}{v.area ? `, ${v.area}` : ""}</option>)}
                    </select></Field>
                  ) : (
                    <p className="mt-3 text-sm"><Link href="/org/places" className="font-semibold text-neon underline">{g.noVenue}</Link></p>
                  )}
                </div>
                <div>
                  <label htmlFor="gDate" className={label}>{g.date}</label>
                  <Field><input id="gDate" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className={input} /></Field>
                </div>
                <div>
                  <p className={label}>{g.organiser}</p>
                  <Field><span className="py-3 text-white/80">{organiser}</span></Field>
                </div>
                <div>
                  <label htmlFor="gFrom" className={label}>{g.start}</label>
                  <Field><input id="gFrom" type="time" value={from} onChange={e => e.target.value && setFrom(e.target.value)} className={input} /></Field>
                </div>
                <div>
                  <label htmlFor="gTo" className={label}>{g.end}</label>
                  <Field><input id="gTo" type="time" value={to} onChange={e => e.target.value && setTo(e.target.value)} className={input} /></Field>
                </div>
                <div>
                  <label htmlFor="gMatch" className={label}>{g.matchMin}</label>
                  <Field><input id="gMatch" type="number" inputMode="numeric" min={5} max={180} value={matchMin} onChange={e => setMatchMin(Math.max(0, Number(e.target.value) || 0))} className={input} /></Field>
                </div>
                <div>
                  <label htmlFor="gGap" className={label}>{g.gapMin}</label>
                  <Field><input id="gGap" type="number" inputMode="numeric" min={0} max={60} value={gapMin} onChange={e => setGapMin(Math.max(0, Number(e.target.value) || 0))} className={input} /></Field>
                </div>
                <div>
                  <label htmlFor="gCourts" className={label}>{g.courts}</label>
                  <Field><input id="gCourts" type="number" inputMode="numeric" min={1} max={16} value={courts} onChange={e => setCourts(Math.min(16, Math.max(1, Number(e.target.value) || 1)))} className={input} /></Field>
                </div>
              </div>
              <label htmlFor="gDesc" className={`mt-4 ${label}`}>{g.description}</label>
              <textarea id="gDesc" rows={3} maxLength={1000} value={description} onChange={e => setDescription(e.target.value)}
                className="mt-3 w-full rounded-[18px] border-[1.5px] border-white/10 bg-[#061638] px-3.5 py-3 outline-none focus:border-neon" />
            </section>
          )}

          {step === 1 && (
            <>
              <section className={card}>
                <label htmlFor="gPaste" className={label}>{g.pasteTitle}</label>
                <textarea id="gPaste" rows={4} value={paste} placeholder={g.pastePh} onChange={e => setPaste(e.target.value)}
                  className="mt-3 w-full rounded-[18px] border-[1.5px] border-white/10 bg-[#061638] px-3.5 py-3 outline-none focus:border-neon" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => { addRows(paste.split(/\r?\n/).map(parsePlayerLine).filter((x): x is NonNullable<typeof x> => !!x).map(x => ({ ...x, playerId: null }))); setPaste(""); }}
                    disabled={!paste.trim()} className="inline-flex items-center gap-1.5 rounded-full bg-neon px-4 py-2.5 text-sm font-bold text-ink disabled:opacity-50">
                    <Icon name="plus" className="size-4" /> {g.add}
                  </button>
                  <button type="button" aria-expanded={dbOpen} onClick={() => setDbOpen(o => !o)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
                    <Icon name="users" className="size-4" /> {g.fromDb}
                  </button>
                  <button type="button" disabled={!rows.some(r => r.rating == null)} onClick={() => setRows(rs => rs.map(r => (r.rating == null ? { ...r, rating: 3 } : r)))}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold text-white/80 hover:text-white disabled:opacity-40">
                    <Icon name="spark" className="size-4" /> {g.assignUnset}
                  </button>
                </div>
                <p className={`mt-2 ${soft}`}>{g.pasteHint}</p>
                {note && <p role="status" className="mt-2 text-[13px] font-semibold text-neon">{note}</p>}
                {dbOpen && (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-[#061638] p-3">
                    <Field><Icon name="search" className="size-4 text-white/50" /><input aria-label={g.searchPh} placeholder={g.searchPh} value={q} onChange={e => setQ(e.target.value)} className={input} /></Field>
                    <ul className="mt-2 max-h-64 overflow-y-auto">
                      {found.map(p => (
                        <li key={p.id}>
                          <button type="button" onClick={() => addRows([{ name: p.name, rating: p.rating, playerId: p.id }])}
                            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-white/[.06]">
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                            <span className="num text-[13px] text-white/55" dir="ltr">{p.rating.toFixed(1)}</span>
                            <Icon name="plus" className="size-4 text-neon" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
              <section className={card}>
                <h2 className="font-display font-bold">{fill(g.inEvent, { n: rows.length })}</h2>
                {rows.length === 0 ? (
                  <p className="mt-4 py-6 text-center text-white/60">{g.noPlayers}</p>
                ) : (
                  <ol className="mt-3 divide-y divide-white/10">
                    {rows.map((r, i) => (
                      <li key={r.key} className="flex items-center gap-3 py-2.5">
                        <span className="num w-6 text-center text-[13px] text-white/45">{i + 1}</span>
                        <input aria-label={g.name} value={r.name} maxLength={40} onChange={e => setRow(r.key, { name: e.target.value })}
                          className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 font-semibold outline-none focus:bg-white/[.06]" />
                        {levelSelect(r)}
                        <button type="button" aria-label={g.remove} onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))}
                          className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"><Icon name="x" className="size-4" /></button>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}

          {step === 2 && (
            <>
              <div role="radiogroup" aria-label={g.steps.format} className="grid gap-3 sm:grid-cols-2">
                {KINDS.map(k => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                    className={`rounded-[20px] border p-4 text-start transition-colors ${kind === k ? "border-neon bg-neon/10" : "border-white/10 bg-[#0b2150] hover:border-white/25"}`}>
                    <span className="flex items-center gap-2 font-display font-bold">
                      {g.formats[k]}
                      {kind === k && <span className="ms-auto grid size-5 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-3.5" /></span>}
                    </span>
                    <span className="mt-1 block text-[13px] text-white/60">{g.formatSub[k]}</span>
                  </button>
                ))}
              </div>
              <section className={card}>
                <h2 className="font-display text-lg font-bold">{fill(g.rulesFor, { format: g.formats[kind] })}</h2>
                {kind === "groups" ? (
                  <div className="mt-3">
                    <p className="text-white/70">{g.groupsNote}</p>
                    <Link href="/org/new" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-neon px-5 py-2.5 text-sm font-bold text-ink">{g.groupsGo}</Link>
                  </div>
                ) : (
                  <>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <p className={label}>{g.balance}</p>
                        <Seg value={balance} onChange={setBalance} options={[["mixed", g.balanceMixed], ["similar", g.balanceSimilar]]} />
                      </div>
                      <div>
                        <label htmlFor="gRounds" className={label}>{fill(g.rounds, { n: cap.fit })}</label>
                        <Field><input id="gRounds" type="number" inputMode="numeric" min={1} max={cap.fit || 1} placeholder={fill(g.roundsAuto, { n: cap.fit })}
                          value={rounds ?? ""} onChange={e => setRounds(e.target.value === "" ? null : Math.max(1, Math.min(cap.fit || 1, Number(e.target.value) || 1)))} className={input} /></Field>
                      </div>
                      <div>
                        <label htmlFor="gRace" className={label}>{g.race}</label>
                        <Field><select id="gRace" value={target} onChange={e => setTarget(Number(e.target.value))} className={`${input} bg-[#0b2150]`}>
                          {[3, 4, 5, 6, 7, 9].map(n => <option key={n} value={n}>{fill(g.raceTo, { n })}</option>)}
                        </select></Field>
                      </div>
                    </div>
                    {live && <p className="mt-4 rounded-2xl bg-white/[.05] px-4 py-3 text-[13px] text-white/75">{g.liveNote}</p>}
                  </>
                )}
              </section>
              {pairsOn && (
                <section className={card}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="me-auto font-display font-bold">{g.pairs}</h2>
                    <button type="button" onClick={() => setPairMode("balance")} className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold ${pairMode === "balance" ? "border-neon bg-neon text-ink" : "border-white/15"}`}>{g.pairsBalance}</button>
                    <button type="button" onClick={() => { setPairMode("shuffle"); setSeed(x => x + 1); }} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-semibold hover:bg-white/10">{g.pairsShuffle}</button>
                  </div>
                  <p className={`mt-1 ${soft}`}>{g.pairsHint}</p>
                  <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                    {pairs.map(([a, b], i) => (
                      <li key={i} className="flex items-center gap-2 rounded-xl bg-white/[.05] px-3 py-2 text-sm">
                        <span className="num text-white/45">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{rows[a]?.name} / {rows[b]?.name}</span>
                      </li>
                    ))}
                  </ol>
                  {unpaired && <p className="mt-2 text-[13px] text-white/60">{fill(g.oddPlayer, { name: unpaired.name })}</p>}
                </section>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <section className={card}>
                <h2 className="font-display font-bold">{g.summary}</h2>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {[
                    [g.name, name], [g.venue, venues.find(v => v.id === venueId)?.name ?? ""], [g.date, `${date} · ${from}–${to}`],
                    [g.steps.format, g.formats[kind]], [g.race, fill(g.raceTo, { n: target })], [g.steps.players, String(rows.length)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-white/10 py-1.5"><dt className="text-white/60">{k}</dt><dd className="truncate font-semibold">{v}</dd></div>
                  ))}
                </dl>
              </section>
              <section className={card}>
                <div className="flex items-center gap-2">
                  <h2 className="me-auto font-display font-bold">{g.schedule}</h2>
                  <button type="button" onClick={() => setSeed(x => x + 1)} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-semibold hover:bg-white/10">{g.regenerate}</button>
                </div>
                {live && <p className="mt-2 text-[13px] text-white/65">{g.liveNote}</p>}
                <ol className="mt-3 flex flex-col gap-4">
                  {Array.from({ length: nRounds }, (_, i) => i + 1).map(r => {
                    const ms = plan.filter(m => m.round === r);
                    const on = new Set(ms.flatMap(m => [...m.a, ...m.b]));
                    const resting = rows.filter((_, i) => !on.has(String(i)));
                    return (
                      <li key={r}>
                        <p className="mb-2 text-sm font-bold text-neon" dir="auto">{fill(g.roundAt, { n: r, time: time(r) })}</p>
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {ms.map(m => (
                            <li key={m.court} className="rounded-xl border border-white/10 bg-[#061638] px-3 py-2 text-[13px]">
                              <span className="text-white/50">{fill(g.court, { n: m.court + 1 })}</span>
                              <p className="truncate font-semibold">{m.a.map(x => rows[+x]?.name).join(" / ")}</p>
                              <p className="truncate font-semibold"><span className="text-white/45">vs </span>{m.b.map(x => rows[+x]?.name).join(" / ")}</p>
                            </li>
                          ))}
                        </ul>
                        {resting.length > 0 && <p className="mt-1.5 text-[12px] text-white/55">{g.resting}: {resting.map(p => p.name).join("، ")}</p>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => go(step - 1)} disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-2 py-2.5 font-semibold text-white/70 hover:text-white disabled:invisible">
              <Icon name="chevron" className="size-4 ltr:rotate-180" /> {g.back}
            </button>
            {step < 3 ? (
              <button type="button" onClick={() => go(step + 1)} disabled={step === 2 && kind === "groups"}
                className="inline-flex items-center gap-1.5 rounded-full bg-neon px-6 py-3 font-bold text-ink disabled:opacity-40">
                {g.next} <Icon name="chevron" className="size-4 rtl:rotate-180" />
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={pending || kind === "groups"}
                className="inline-flex items-center gap-1.5 rounded-full bg-neon px-6 py-3 font-bold text-ink disabled:opacity-50">
                <Icon name="spark" className="size-4" /> {pending ? g.generating : g.generate}
              </button>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <section className="rounded-[24px] border border-white/10 bg-[#0b2150] p-5">
            <h2 className="font-display font-bold">{g.capacity}</h2>
            <dl className="mt-3 flex flex-col gap-2.5 text-sm">
              {([
                [g.capPlayers, rows.length], [g.capCourts, courts], [g.capPerRound, cap.perRound], [g.capFit, cap.fit],
                [g.capMatches, kind === "groups" ? 0 : cap.matches], [g.capPerPlayer, cap.perPlayer], [g.capResting, cap.resting],
              ] as [string, number][]).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="text-white/65">{k}</dt>
                  <dd className="num font-display text-base font-bold" dir="ltr">{v}</dd>
                </div>
              ))}
              {cap.rounds > 0 && (
                <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                  <dt className="text-white/65">{g.capFinish}</dt>
                  <dd className="num font-display text-base font-bold text-neon" dir="ltr">{pad(Math.floor(cap.finish / 60) % 24)}:{pad(cap.finish % 60)}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="rounded-[24px] bg-neon p-5 text-ink">
            <h2 className="font-display font-bold">{g.howTitle}</h2>
            <p className="mt-2 text-[13px] leading-relaxed">{g.howBody}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
