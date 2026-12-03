"use client";

import { useRef, useState, useTransition } from "react";
import { createMatchAction } from "@/app/actions/matches";
import { useT } from "@/i18n/client";
import { Field, Primary } from "../auth/LoginFlow";
import { intlLocale, UTC_OFFSET } from "@/lib/region";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clamp = (v: number) => Math.round(Math.min(7, Math.max(0, v)) * 10) / 10;

export function NewMatchForm({ myRating }: { myRating: number }) {
  const t = useT();
  const days = useRef([0, 1, 2].map(n => { const d = new Date(); d.setDate(d.getDate() + n); return d; })).current;
  const [venue, setVenue] = useState("");
  const [court, setCourt] = useState("");
  const [date, setDate] = useState(ymd(days[0]!));
  const [time, setTime] = useState("20:00");
  const [any, setAny] = useState(false);
  const [lo, setLo] = useState(clamp(myRating - 0.5));
  const [hi, setHi] = useState(clamp(myRating + 0.5));
  const [join, setJoin] = useState(true);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const chip = (on: boolean) =>
    `flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`;
  const dayName = (d: Date, i: number) => i === 0 ? t.matches.today : i === 1 ? t.matches.tomorrow
    : new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long" }).format(d);

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={e => {
      e.preventDefault();
      setError(null);
      if (venue.trim().length < 2) return setError(t.matches.err.venue);
      start(async () => {
        const r = await createMatchAction({
          venue, court, startsAt: `${date}T${time}:00${UTC_OFFSET}`, levelMin: any ? 0 : lo, levelMax: any ? 7 : hi, note, join,
        });
        if (r && !r.ok) setError((t.matches.err as Record<string, string>)[r.error] ?? t.org.invalid);
      });
    }}>
      <section className="glass rounded-[26px] p-5">
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <div>
            <label htmlFor="mv" className="block text-sm font-semibold">{t.matches.venue}</label>
            <Field><input id="mv" autoFocus maxLength={80} placeholder={t.matches.venuePh} value={venue} onChange={e => setVenue(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
          </div>
          <div>
            <label htmlFor="mc" className="block text-sm font-semibold">{t.matches.courtLabel}</label>
            <Field><input id="mc" maxLength={12} placeholder={t.matches.courtPh} value={court} onChange={e => setCourt(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
          </div>
        </div>
        <p className="mt-4 text-sm font-semibold">{t.matches.date}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {days.map((d, i) => <button key={i} type="button" onClick={() => setDate(ymd(d))} className={chip(date === ymd(d))}>{dayName(d, i)}</button>)}
        </div>
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Field><input aria-label={t.org.date} type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          <Field><input aria-label={t.org.time} type="time" step={900} value={time} onChange={e => e.target.value && setTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        </div>
      </section>

      <section className="glass rounded-[26px] p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">{t.matches.band}</p>
          <b className="num" dir="ltr">{any ? t.matches.openLevel : `${lo.toFixed(1)} – ${hi.toFixed(1)}`}</b>
        </div>
        <p className="mt-1 text-[13px] text-muted">{t.matches.bandHint}</p>
        {!any && (
          <>
            <label className="mt-3 block text-[13px] text-muted" htmlFor="lo">{t.org.from} <bdi dir="ltr">{lo.toFixed(1)}</bdi></label>
            <input id="lo" type="range" min={0} max={7} step={0.1} value={lo} dir="ltr" className="w-full accent-blue" onChange={e => { const v = Number(e.target.value); setLo(v); if (v > hi) setHi(v); }} />
            <label className="block text-[13px] text-muted" htmlFor="hi">{t.org.to} <bdi dir="ltr">{hi.toFixed(1)}</bdi></label>
            <input id="hi" type="range" min={0} max={7} step={0.1} value={hi} dir="ltr" className="w-full accent-blue" onChange={e => { const v = Number(e.target.value); setHi(v); if (v < lo) setLo(v); }} />
          </>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={any} onChange={e => setAny(e.target.checked)} className="size-5 accent-blue" /> {t.matches.anyLevel}
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={join} onChange={e => setJoin(e.target.checked)} className="size-5 accent-blue" /> {t.matches.joinMe}
        </label>
        <label htmlFor="mn" className="mt-4 block text-sm font-semibold">{t.matches.note}</label>
        <Field><input id="mn" maxLength={140} placeholder={t.matches.notePh} value={note} onChange={e => setNote(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
      </section>

      {error && <p role="alert" className="text-center text-sm font-semibold text-[#c42a43]">{error}</p>}
      <Primary pending={pending}>{t.matches.createBtn}</Primary>
    </form>
  );
}
