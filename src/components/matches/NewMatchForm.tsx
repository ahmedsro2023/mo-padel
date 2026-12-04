"use client";

import { useRef, useState, useTransition } from "react";
import { createMatchAction } from "@/app/actions/matches";
import { useT } from "@/i18n/client";
import type { Venue } from "@/lib/data/venues";
import { Field } from "../auth/LoginFlow";
import { chip, DateStub, label, LevelRail, LevelRange, soft, Step } from "../org/FormKit";
import { Icon } from "../ui";
import { dayOfMonth, fmtTime, shortMonth } from "@/components/format";
import { intlLocale, UTC_OFFSET } from "@/lib/region";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clamp = (v: number) => Math.round(Math.min(7, Math.max(0, v)) * 10) / 10;

export function NewMatchForm({ myRating, places = [] }: { myRating: number; places?: Venue[] }) {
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
  const dayName = (d: Date, i: number) => i === 0 ? t.matches.today : i === 1 ? t.matches.tomorrow
    : new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long" }).format(d);

  const when = new Date(`${date}T${time}:00${UTC_OFFSET}`);

  return (
    <form noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start" onSubmit={e => {
      e.preventDefault();
      setError(null);
      if (venue.trim().length < 2) return setError(places.length ? t.matches.pickPlace : t.matches.err.venue);
      start(async () => {
        const r = await createMatchAction({
          venue, court, startsAt: `${date}T${time}:00${UTC_OFFSET}`, levelMin: any ? 0 : lo, levelMax: any ? 7 : hi, note, join,
        });
        if (r && !r.ok) setError((t.matches.err as Record<string, string>)[r.error] ?? t.org.invalid);
      });
    }}>
      <div className="flex min-w-0 flex-col gap-4">
        <Step n={1} title={t.mk.where}>
          {places.length > 0 && (
            <>
              <p className={label}>{t.matches.pickPlace}</p>
              <div role="radiogroup" aria-label={t.matches.pickPlace} className="no-scrollbar -mx-1 mt-2 mb-4 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1">
                {places.map(v => {
                  const on = v.name === venue;
                  return (
                    <button key={v.id} type="button" role="radio" aria-checked={on} onClick={() => setVenue(v.name)}
                      className={`w-40 flex-none snap-start overflow-hidden rounded-2xl border bg-[#061638] text-start transition ${on ? "border-neon ring-2 ring-neon" : "border-white/12"}`}>
                      <span className="relative block aspect-[4/3] bg-[linear-gradient(135deg,#1638E8,#0A1A5C)]">
                        {v.photoUrl
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={v.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
                          : <span className="grid size-full place-items-center text-white/60"><Icon name="pin" className="size-7" /></span>}
                        {on && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
                      </span>
                      <span className="block px-3 py-2">
                        <span className="line-clamp-1 text-sm font-bold">{v.name}</span>
                        <span className="line-clamp-1 text-[12px] text-white/55">{v.area || " "}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className={places.length ? "max-w-[160px]" : "grid grid-cols-[1fr_110px] gap-3"}>
            {places.length === 0 && (
              <div>
                <label htmlFor="mv" className={label}>{t.matches.venue}</label>
                <Field><input id="mv" autoFocus maxLength={80} placeholder={t.matches.venuePh} value={venue} onChange={e => setVenue(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
              </div>
            )}
            <div>
              <label htmlFor="mc" className={label}>{t.matches.courtLabel}</label>
              <Field><input id="mc" maxLength={12} placeholder={t.matches.courtPh} value={court} onChange={e => setCourt(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
            </div>
          </div>
          <p className={`mt-5 ${label}`}>{t.matches.date}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {days.map((d, i) => <button key={i} type="button" onClick={() => setDate(ymd(d))} className={chip(date === ymd(d))}>{dayName(d, i)}</button>)}
          </div>
          <div className="mt-1 grid grid-cols-2 gap-3">
            <Field><input aria-label={t.org.date} type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
            <Field><input aria-label={t.org.time} type="time" step={900} value={time} onChange={e => e.target.value && setTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          </div>
        </Step>

        <Step n={2} title={t.mk.who} hint={t.matches.bandHint}>
          <div className="mb-3 flex items-center justify-between">
            <span className={soft}>{t.matches.band}</span>
            <b className="num" dir="ltr">{any ? t.matches.openLevel : `${lo.toFixed(1)} – ${hi.toFixed(1)}`}</b>
          </div>
          <LevelRail lo={lo} hi={hi} any={any} />
          {!any && <LevelRange lo={lo} hi={hi} setLo={setLo} setHi={setHi} fromLabel={t.org.from} toLabel={t.org.to} />}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-3.5 text-sm font-semibold">
              <input type="checkbox" checked={any} onChange={e => setAny(e.target.checked)} className="size-5 accent-neon" /> {t.matches.anyLevel}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-3.5 text-sm font-semibold">
              <input type="checkbox" checked={join} onChange={e => setJoin(e.target.checked)} className="size-5 accent-neon" /> {t.matches.joinMe}
            </label>
          </div>
        </Step>

        <Step n={3} title={t.mk.last}>
          <label htmlFor="mn" className={label}>{t.matches.note}</label>
          <Field><input id="mn" maxLength={140} placeholder={t.matches.notePh} value={note} onChange={e => setNote(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
        </Step>
      </div>

      {/* live preview: the match card other players will see */}
      <aside className="flex flex-col gap-3 lg:sticky lg:top-6">
        <p className="hidden text-[13px] font-semibold text-white/60 lg:block">{t.mk.preview}</p>
        <div className="relative hidden overflow-hidden rounded-[26px] bg-blue p-5 lg:block">
          <div aria-hidden className="absolute -end-16 -top-20 h-48 w-48 -skew-x-12 rounded-[40px] bg-neon/90" />
          <div className="relative flex items-start gap-3">
            <DateStub day={dayOfMonth(when)} month={shortMonth(when, t.locale)} time={fmtTime(when, t.locale)} />
            <div className="min-w-0 flex-1 pt-1">
              <h3 className="font-display text-lg leading-tight font-bold break-words">{venue.trim() || t.matches.venuePh}</h3>
              {court && <p className="mt-1 text-sm text-white/80">{t.matches.courtLabel} <bdi dir="ltr">{court}</bdi></p>}
            </div>
          </div>
          <div className="relative mt-5 rounded-2xl bg-[#061638]/70 p-4">
            <div className="mb-1.5 flex justify-between text-[12px] text-white/60"><span>{t.matches.band}</span><b className="num text-white" dir="ltr">{any ? t.matches.openLevel : `${lo.toFixed(1)} – ${hi.toFixed(1)}`}</b></div>
            <LevelRail lo={lo} hi={hi} any={any} compact />
            <p className="mt-4 text-[12px] text-white/60">{t.mk.seats}</p>
            <div className="mt-2 flex gap-2">
              {[0, 1, 2, 3].map(i => (
                <span key={i} className={`grid size-10 place-items-center rounded-full ${i === 0 && join ? "bg-neon text-ink" : "border border-dashed border-white/30 text-white/40"}`}>
                  <Icon name="user" className="size-4" />
                </span>
              ))}
            </div>
            {note.trim() && <p className="mt-4 text-sm text-white/80">{note}</p>}
          </div>
        </div>
        {error && <p role="alert" className="rounded-2xl bg-[#c42a43] px-4 py-3 text-center text-sm font-semibold text-white">{error}</p>}
        <button type="submit" disabled={pending} className="btn btn-neon w-full disabled:opacity-60">{pending ? "…" : t.matches.createBtn}</button>
      </aside>
    </form>
  );
}
