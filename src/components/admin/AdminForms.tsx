"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import {
  adminDeleteMatchAction, adminDeletePlayerAction, adminUpdateMatchAction, adminUpdatePlayerAction,
  deleteTournamentAction, updateTournamentAction,
} from "@/app/actions/admin";
import { adminResetAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/LoginFlow";
import { fill, type Dict } from "@/i18n";
import { useT } from "@/i18n/client";
import { ShareMessageField } from "@/components/org/ShareMessageField";
import { fmtDay, fmtTime, SITE } from "@/lib/links/share";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/links/templates";
import { UTC_OFFSET } from "@/lib/region";

const input = "min-w-0 flex-1 bg-transparent py-3 outline-none";
type Side = "right" | "left" | "both";
type Msg = { ok: boolean; text: string } | null;

function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className="mt-4 block text-sm font-semibold">{children}</label>;
}

function Status({ msg }: { msg: Msg }) {
  return msg ? <p role="status" className={`mt-3 text-sm font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>{msg.text}</p> : null;
}

function Choice<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`rounded-full border px-4 py-2 text-sm font-semibold ${value === v ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Asks first, then deletes and goes to `then`. */
export function DeleteButton({ confirmText, run, then, label }: {
  confirmText: string; run: () => Promise<{ ok: boolean; error?: string }>; then: string; label?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button type="button" disabled={pending} onClick={() => {
        if (!window.confirm(confirmText)) return;
        start(async () => {
          const r = await run();
          if (r.ok) { router.push(then); router.refresh(); return; }
          setErr(r.error === "organizer" ? t.admin.organizerErr : r.error === "forbidden" ? t.admin.forbidden : t.admin.err.invalid);
        });
      }} className="btn btn-sm border border-[#c42a43]/30 bg-[#fde7ea] text-[#c42a43] disabled:opacity-50">
        {pending ? "…" : label ?? t.admin.delete}
      </button>
      {err && <p role="alert" className="mt-2 text-sm font-semibold text-[#c42a43]">{err}</p>}
    </>
  );
}

const profileErr = (t: Dict, e: string) =>
  e === "name" ? t.acct.err.name : e === "phone_invalid" ? t.acct.err.phone_invalid : e === "email_invalid" ? t.acct.err.email_invalid
    : e === "phone_taken" ? t.acct.err.phone_taken : e === "email_taken" ? t.acct.err.email_taken : t.admin.forbidden;

export function PlayerEditForm({ p }: { p: { id: string; name: string; side: Side; rating: number; phone: string; email: string; organizer: boolean } }) {
  const t = useT();
  const [name, setName] = useState(p.name);
  const [side, setSide] = useState<Side>(p.side);
  const [rating, setRating] = useState(String(p.rating));
  const [phone, setPhone] = useState(p.phone);
  const [email, setEmail] = useState(p.email);
  const [msg, setMsg] = useState<Msg>(null);
  const [reset, setReset] = useState<Msg>(null);
  const [pending, start] = useTransition();

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_320px] md:items-start">
      <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await adminUpdatePlayerAction(p.id, { name, side, rating: Number(rating), phone, email });
          setMsg(r.ok ? { ok: true, text: t.admin.saved } : { ok: false, text: profileErr(t, r.error) });
        });
      }}>
        <Label htmlFor="ap-name">{t.admin.name}</Label>
        <Field><input id="ap-name" value={name} onChange={e => setName(e.target.value)} className={input} /></Field>
        <p className="mt-4 text-sm font-semibold">{t.admin.side}</p>
        <Choice value={side} onChange={setSide} options={[["right", t.sides.right], ["left", t.sides.left], ["both", t.sides.both]]} />
        <Label htmlFor="ap-rating">{t.admin.level}</Label>
        <Field ltr><input id="ap-rating" type="number" inputMode="decimal" min={0} max={7} step={0.1} value={rating}
          onChange={e => setRating(e.target.value)} className={input} /></Field>
        <Label htmlFor="ap-phone">{t.admin.mobile}</Label>
        <Field ltr><input id="ap-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={input} /></Field>
        <Label htmlFor="ap-email">{t.admin.email}</Label>
        <Field ltr><input id="ap-email" type="email" value={email} onChange={e => setEmail(e.target.value)} className={input} /></Field>
        <Status msg={msg} />
        <button disabled={pending} className="btn btn-neon mt-5 w-full disabled:opacity-50">{pending ? "…" : t.admin.save}</button>
      </form>

      <div className="flex flex-col gap-4">
        <section className="glass rounded-[26px] p-5">
          <h2 className="font-bold">{t.admin.resetTitle}</h2>
          <p className="mt-1 text-[13px] text-muted">{t.admin.resetSub}</p>
          <button type="button" disabled={pending || !p.phone} className="btn btn-ink btn-sm mt-3 w-full disabled:opacity-50" onClick={() => start(async () => {
            const r = await adminResetAction(p.phone);
            setReset(r.ok ? { ok: true, text: fill(t.admin.done, { name: r.name, temp: r.temp }) } : { ok: false, text: t.admin[r.error] });
          })}>{t.admin.reset}</button>
          {reset && <p role="status" className={`mt-2 text-sm font-semibold select-all ${reset.ok ? "text-ok" : "text-[#c42a43]"}`}>{reset.text}</p>}
          {reset?.ok && <p className="mt-1 text-[13px] text-muted">{t.admin.doneSub}</p>}
        </section>
        {!p.organizer && (
          <section className="glass rounded-[26px] p-5">
            <DeleteButton confirmText={fill(t.admin.confirmPlayer, { name: p.name })} run={() => adminDeletePlayerAction(p.id)} then="/org/players?tab=accounts" />
          </section>
        )}
      </div>
    </div>
  );
}

export interface TournamentFormData {
  id: string; name: string; date: string; time: string; venueId: string | null; venueName: string;
  venues: { id: string; name: string }[]; capacity: number; levelMin: number; levelMax: number;
  approvalMode: "auto" | "manual"; prize: string; rules: string; status: "draft" | "open" | "running" | "closed";
  social: boolean; back: string;
  description: string; endTime: string; closeDate: string; closeTime: string; isPrivate: boolean; courts: string;
  category: string; socialEntry: "solo" | "pairs" | "both"; shareMessage: string;
}

export function TournamentEditForm({ d }: { d: TournamentFormData }) {
  const t = useT();
  const router = useRouter();
  const [f, setF] = useState(d);
  const set = <K extends keyof TournamentFormData>(k: K, v: TournamentFormData[K]) => setF(x => ({ ...x, [k]: v }));
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const when = new Date(`${f.date}T${f.time || "00:00"}:00${UTC_OFFSET}`);
  const places = d.venueId && !d.venues.some(v => v.id === d.venueId) ? [{ id: d.venueId, name: d.venueName }, ...d.venues] : d.venues;

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_320px] md:items-start">
      <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await updateTournamentAction(d.id, {
            name: f.name, startsAt: `${f.date}T${f.time}:00${UTC_OFFSET}`, venueId: f.venueId, venueName: f.venueName,
            capacity: Number(f.capacity), levelMin: Number(f.levelMin), levelMax: Number(f.levelMax),
            approvalMode: f.approvalMode, prize: f.prize, rules: f.rules, status: f.status,
            description: f.description, isPrivate: f.isPrivate, category: f.category, socialEntry: f.socialEntry,
            endsAt: f.endTime ? `${f.date}T${f.endTime}:00${UTC_OFFSET}` : "",
            closesAt: f.closeDate ? `${f.closeDate}T${f.closeTime || "18:00"}:00${UTC_OFFSET}` : "",
            courts: f.courts.split(/[,،\n]/).map(c => c.trim()).filter(Boolean),
          });
          if (r.ok) { setMsg({ ok: true, text: t.admin.saved }); router.refresh(); return; }
          setMsg({ ok: false, text: r.error === "forbidden" ? t.admin.forbidden : r.error === "closes" ? t.ev.err.closes : r.error === "message" ? t.shareMsg.err : t.admin.err[r.error] });
        });
      }}>
        <Label htmlFor="at-name">{t.admin.name}</Label>
        <Field><input id="at-name" value={f.name} onChange={e => set("name", e.target.value)} className={input} /></Field>
        <Label htmlFor="at-cat">{t.ev.category}</Label>
        <Field><input id="at-cat" value={f.category} maxLength={30} placeholder={t.ev.categoryPh} onChange={e => set("category", e.target.value)} className={input} /></Field>
        <Label htmlFor="at-desc">{t.ev.description}</Label>
        <textarea id="at-desc" rows={3} value={f.description} maxLength={1500} onChange={e => set("description", e.target.value)}
          className="mt-3 w-full rounded-[18px] border-[1.5px] border-ink/10 bg-white p-3.5 text-sm outline-none focus:border-blue" />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="at-date">{t.admin.date}</Label>
            <Field ltr><input id="at-date" type="date" value={f.date} onChange={e => set("date", e.target.value)} className={input} /></Field>
          </div>
          <div>
            <Label htmlFor="at-time">{t.admin.time}</Label>
            <Field ltr><input id="at-time" type="time" value={f.time} onChange={e => set("time", e.target.value)} className={input} /></Field>
          </div>
        </div>
        <Label htmlFor="at-end">{t.ev.ends}</Label>
        <Field ltr><input id="at-end" type="time" value={f.endTime} onChange={e => set("endTime", e.target.value)} className={input} /></Field>
        <Label htmlFor="at-venue">{t.admin.venue}</Label>
        <Field>
          <select id="at-venue" value={f.venueId ?? ""} className={input} onChange={e => {
            const v = places.find(x => x.id === e.target.value);
            setF(x => ({ ...x, venueId: v?.id ?? null, venueName: v?.name ?? x.venueName }));
          }}>
            {!f.venueId && <option value="">{f.venueName}</option>}
            {places.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </Field>
        <Label htmlFor="at-courts">{t.ev.courts}</Label>
        <Field><input id="at-courts" value={f.courts} placeholder={t.ev.courtsPh} onChange={e => set("courts", e.target.value)} className={input} /></Field>
        <Label htmlFor="at-cap">{d.social ? t.admin.capacitySocial : t.admin.capacity}</Label>
        <Field ltr><input id="at-cap" type="number" min={4} max={64} value={f.capacity} onChange={e => set("capacity", Number(e.target.value))} className={input} /></Field>
        {!d.social && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="at-lo">{t.admin.levelMin}</Label>
                <Field ltr><input id="at-lo" type="number" min={0} max={7} step={0.1} value={f.levelMin} onChange={e => set("levelMin", Number(e.target.value))} className={input} /></Field>
              </div>
              <div>
                <Label htmlFor="at-hi">{t.admin.levelMax}</Label>
                <Field ltr><input id="at-hi" type="number" min={0} max={7} step={0.1} value={f.levelMax} onChange={e => set("levelMax", Number(e.target.value))} className={input} /></Field>
              </div>
            </div>
            <p className="mt-4 text-sm font-semibold">{t.admin.approval}</p>
            <Choice value={f.approvalMode} onChange={v => set("approvalMode", v)} options={[["auto", t.admin.approvalAuto], ["manual", t.admin.approvalManual]]} />
          </>
        )}
        {d.social && <>
          <p className="mt-4 text-sm font-semibold">{t.ev.socialEntry}</p>
          <Choice value={f.socialEntry} onChange={v => set("socialEntry", v)} options={[["solo", t.ev.solo], ["pairs", t.ev.pairs], ["both", t.ev.both]]} />
        </>}
        <p className="mt-4 text-sm font-semibold">{t.ev.closes}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field ltr><input aria-label={t.ev.closes} type="date" value={f.closeDate} onChange={e => set("closeDate", e.target.value)} className={input} /></Field>
          <Field ltr><input aria-label={t.admin.time} type="time" value={f.closeTime} onChange={e => set("closeTime", e.target.value)} className={input} /></Field>
        </div>
        <p className="mt-1 text-[13px] text-muted">{t.ev.closesHint}</p>
        <label className="mt-4 flex items-start gap-3 rounded-2xl bg-ink/5 p-3.5">
          <input type="checkbox" checked={f.isPrivate} onChange={e => set("isPrivate", e.target.checked)} className="mt-1 size-5 accent-blue" />
          <span><b className="block text-sm">{t.ev.private}</b><span className="text-[13px] text-muted">{t.ev.privateSub}</span></span>
        </label>
        <Label htmlFor="at-prize">{t.admin.prize}</Label>
        <Field><input id="at-prize" value={f.prize} maxLength={120} onChange={e => set("prize", e.target.value)} className={input} /></Field>
        {!d.social && (
          <>
            <Label htmlFor="at-rules">{t.admin.rules}</Label>
            <textarea id="at-rules" rows={6} value={f.rules} onChange={e => set("rules", e.target.value)}
              className="mt-3 w-full rounded-[18px] border-[1.5px] border-ink/10 bg-white p-3.5 text-sm outline-none focus:border-blue" />
          </>
        )}
        <ShareMessageField title={t.shareMsg.title} sub={t.shareMsg.hint} value={f.shareMessage} onChange={v => set("shareMessage", v)}
          keys={d.social ? TEMPLATE_PLACEHOLDERS.announce.filter(k => k !== "level") : TEMPLATE_PLACEHOLDERS.announce} sample={{
            name: f.name || "…", date: fmtDay(when, t.locale), time: fmtTime(when, t.locale), venue: f.venueName || "…",
            level: `${Number(f.levelMin).toFixed(1)}–${Number(f.levelMax).toFixed(1)}`, places: "…", link: `${SITE}/t/…`,
          }} />
        <p className="mt-4 text-sm font-semibold">{t.admin.status}</p>
        <Choice value={f.status} onChange={v => set("status", v)}
          options={[["draft", t.ev.draftTag], ["open", t.admin.statuses.open], ["running", t.admin.statuses.running], ["closed", t.admin.statuses.closed]]} />
        <p className="mt-4 text-[13px] text-muted">{t.admin.linkStays}</p>
        <Status msg={msg} />
        <button disabled={pending} className="btn btn-neon mt-5 w-full disabled:opacity-50">{pending ? "…" : t.admin.save}</button>
      </form>
      <section className="glass rounded-[26px] p-5">
        <DeleteButton confirmText={fill(t.admin.confirmTournament, { name: d.name })} run={() => deleteTournamentAction(d.id)} then={d.back} />
      </section>
    </div>
  );
}

export interface MatchFormData { id: string; venue: string; court: string; date: string; time: string; levelMin: number; levelMax: number; note: string }

export function MatchEditForm({ d }: { d: MatchFormData }) {
  const t = useT();
  const router = useRouter();
  const [f, setF] = useState(d);
  const set = <K extends keyof MatchFormData>(k: K, v: MatchFormData[K]) => setF(x => ({ ...x, [k]: v }));
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_320px] md:items-start">
      <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await adminUpdateMatchAction(d.id, {
            venue: f.venue, court: f.court, note: f.note, startsAt: `${f.date}T${f.time}:00${UTC_OFFSET}`,
            levelMin: Number(f.levelMin), levelMax: Number(f.levelMax),
          });
          if (r.ok) { setMsg({ ok: true, text: t.admin.saved }); router.refresh(); return; }
          setMsg({ ok: false, text: r.error === "forbidden" ? t.admin.forbidden : t.admin.err[r.error] });
        });
      }}>
        <Label htmlFor="am-venue">{t.admin.venue}</Label>
        <Field><input id="am-venue" value={f.venue} onChange={e => set("venue", e.target.value)} className={input} /></Field>
        <Label htmlFor="am-court">{t.admin.court}</Label>
        <Field><input id="am-court" value={f.court} onChange={e => set("court", e.target.value)} className={input} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="am-date">{t.admin.date}</Label>
            <Field ltr><input id="am-date" type="date" value={f.date} onChange={e => set("date", e.target.value)} className={input} /></Field>
          </div>
          <div>
            <Label htmlFor="am-time">{t.admin.time}</Label>
            <Field ltr><input id="am-time" type="time" value={f.time} onChange={e => set("time", e.target.value)} className={input} /></Field>
          </div>
          <div>
            <Label htmlFor="am-lo">{t.admin.levelMin}</Label>
            <Field ltr><input id="am-lo" type="number" min={0} max={7} step={0.1} value={f.levelMin} onChange={e => set("levelMin", Number(e.target.value))} className={input} /></Field>
          </div>
          <div>
            <Label htmlFor="am-hi">{t.admin.levelMax}</Label>
            <Field ltr><input id="am-hi" type="number" min={0} max={7} step={0.1} value={f.levelMax} onChange={e => set("levelMax", Number(e.target.value))} className={input} /></Field>
          </div>
        </div>
        <Label htmlFor="am-note">{t.admin.note}</Label>
        <Field><input id="am-note" value={f.note} maxLength={200} onChange={e => set("note", e.target.value)} className={input} /></Field>
        <Status msg={msg} />
        <button disabled={pending} className="btn btn-neon mt-5 w-full disabled:opacity-50">{pending ? "…" : t.admin.save}</button>
      </form>
      <section className="glass rounded-[26px] p-5">
        <DeleteButton confirmText={t.admin.confirmMatch} run={() => adminDeleteMatchAction(d.id)} then="/org/matches" />
      </section>
    </div>
  );
}

/** Small delete button for list rows. */
export function RowDelete({ kind, id, name }: { kind: "player" | "tournament" | "match"; id: string; name: string }) {
  const t = useT();
  const text = kind === "player" ? fill(t.admin.confirmPlayer, { name }) : kind === "tournament" ? fill(t.admin.confirmTournament, { name }) : t.admin.confirmMatch;
  const run = () => (kind === "player" ? adminDeletePlayerAction(id) : kind === "tournament" ? deleteTournamentAction(id) : adminDeleteMatchAction(id));
  return <DeleteButton confirmText={text} run={run} then={kind === "player" ? "/org/players?tab=accounts" : kind === "tournament" ? "/org/events?all=1" : "/org/matches"} />;
}
