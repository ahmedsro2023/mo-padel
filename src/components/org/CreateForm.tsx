"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { checkSlugAction, createTournament, suggestSlug, type CreateDraft } from "@/app/actions/org";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { LEVEL_GROUPS } from "@/lib/levels";
import type { SlugCheck } from "@/lib/links/slug";
import { suggestFormat } from "@/lib/validation";
import { Field, Primary } from "../auth/LoginFlow";
import { Icon } from "../ui";
import { VenuePicker } from "./VenuePicker";
import { defaultRules, RULES_MAX } from "@/content/padel-rules";
import type { Venue } from "@/lib/data/venues";
import { intlLocale, UTC_OFFSET } from "@/lib/region";
import { ShareMessageField } from "./ShareMessageField";
import { fmtDay, fmtTime, SITE } from "@/lib/links/share";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/links/templates";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function nextDays() {
  const today = new Date();
  const thu = new Date(today); thu.setDate(today.getDate() + ((4 - today.getDay() + 7) % 7 || 7));
  const fri = new Date(thu); fri.setDate(thu.getDate() + 1);
  const thu2 = new Date(thu); thu2.setDate(thu.getDate() + 7);
  return [thu, fri, thu2];
}
const chip = (on: boolean) =>
  `flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`;

export function CreateForm({ venues, covers }: { venues: Venue[]; covers: readonly string[] }) {
  const t = useT();
  const days = useRef(nextDays()).current;
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [manual, setManual] = useState(false);
  const [check, setCheck] = useState<SlugCheck | null>(null);
  const [date, setDate] = useState(ymd(days[0]!));
  const [time, setTime] = useState("19:00");
  const [kind, setKind] = useState<"social" | "competition" | "league">("competition");
  const playType: CreateDraft["playType"] = kind === "social" ? "social" : "competition";
  const [description, setDescription] = useState("");
  const [endTime, setEndTime] = useState("");
  const [closeDate, setCloseDate] = useState("");
  const [closeTime, setCloseTime] = useState("18:00");
  const [isPrivate, setPrivate] = useState(false);
  const [courtsText, setCourtsText] = useState("");
  const [category, setCategory] = useState("");
  const [socialEntry, setSocialEntry] = useState<"solo" | "pairs" | "both">("solo");
  const [rules, setRules] = useState<string>(defaultRules(t.locale));
  const [shareMessage, setShareMessage] = useState("");
  const [place, setPlace] = useState<Venue | null>(venues.length === 1 ? venues[0]! : null);
  const social = playType === "social";
  const [levelMin, setMin] = useState(3.0);
  const [levelMax, setMax] = useState(3.9);
  const [capacity, setCapacity] = useState(16);
  const [matchFormat, setMatchFormat] = useState<CreateDraft["matchFormat"]>("oneSet");
  const [approvalMode, setApproval] = useState<CreateDraft["approvalMode"]>("auto");
  const [more, setMore] = useState(false);
  const [teamCap, setTeamCap] = useState<number | null>(null);
  const [prize, setPrize] = useState("");
  const [cover, setCover] = useState(place?.photoUrl ? -1 : 0);
  const pickPlace = (v: Venue) => { setPlace(v); setCover(v.photoUrl ? -1 : cover === -1 ? 0 : cover); };
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const startsAt = `${date}T${time}:00${UTC_OFFSET}`;

  // live slug: from the name unless the organizer edited it
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      if (manual) setCheck(slug ? await checkSlugAction(slug) : null);
      else if (name.trim()) {
        const r = await suggestSlug(name, startsAt);
        setSlug(r.slug);
        setCheck(r.slug ? r.check : null);
      } else { setSlug(""); setCheck(null); }
    }, 300);
    return () => clearTimeout(timer.current);
  }, [name, slug, manual, startsAt]);

  const submit = (draft: boolean) => {
    setError(null);
    if (name.trim().length < 3) return setError(t.org.slugErr.empty);
    if (!check?.ok) return setError(t.org.slugErr[check?.ok === false ? check.reason : "empty"]);
    if (!place) return setError(t.place.err.pick);
    start(async () => {
      const r = await createTournament({
        name: name.trim(), slug, startsAt, venueId: place.id, levelMin, levelMax, teamCap, capacity,
        matchFormat, approvalMode, prize: prize.trim(), coverIndex: cover, playType, rules,
        league: kind === "league", description, isPrivate, category, socialEntry, draft, shareMessage,
        endsAt: endTime ? `${date}T${endTime}:00${UTC_OFFSET}` : "",
        closesAt: closeDate ? `${closeDate}T${closeTime || "18:00"}:00${UTC_OFFSET}` : "",
        courts: courtsText.split(/[,،\n]/).map(c => c.trim()).filter(Boolean),
      });
      // success redirects; we only get here on failure
      if (r?.error === "slug" && r.check && !r.check.ok) { setCheck(r.check); setError(t.org.slugErr[r.check.reason]); }
      else if (r?.field === "closesAt") setError(t.ev.err.closes);
      else if (r) setError(t.org.invalid);
    });
  };

  const levelGroupOn = (i: number) => levelMin === LEVEL_GROUPS[i]!.min && Math.abs(levelMax - LEVEL_GROUPS[i]!.max) < 0.01;

  return (
    <form noValidate onSubmit={e => { e.preventDefault(); submit(false); }} className="flex flex-col gap-4 pb-28 md:pb-0">
      <Card>
        <label htmlFor="nName" className="block text-sm font-semibold">{t.org.name}</label>
        <Field>
          <input id="nName" autoFocus maxLength={60} placeholder={t.org.namePh} value={name} onChange={e => setName(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
        <label htmlFor="nDesc" className="mt-4 block text-sm font-semibold">{t.ev.description}</label>
        <textarea id="nDesc" value={description} maxLength={1500} rows={3} placeholder={t.ev.descriptionPh} onChange={e => setDescription(e.target.value)}
          className="mt-2 w-full resize-y rounded-2xl border border-ink/10 bg-white p-3.5 text-[15px] leading-relaxed outline-none focus:border-blue" />
        <label htmlFor="nSlug" className="mt-4 block text-sm font-semibold">{t.org.link}</label>
        <Field ltr>
          <span className="font-semibold text-muted">mopadel.app/t/</span>
          <input id="nSlug" value={slug} maxLength={32} placeholder="cup-sheikh-zayed-dec" autoCapitalize="off" spellCheck={false} inputMode="url"
            onChange={e => { setManual(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-")); }}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[16px] font-semibold text-deep outline-none" />
        </Field>
        <div aria-live="polite" className="mt-2 text-[13px]">
          {!slug ? <p className="text-muted">{t.org.linkHint}</p>
            : check?.ok ? <p className="flex items-center gap-1 font-semibold text-ok"><Icon name="check" className="size-4" /> {t.org.linkFree}{manual ? "" : ` · ${t.org.linkAuto}`}</p>
            : check ? (
              <div>
                <p className="font-semibold text-[#c42a43]">{t.org.slugErr[check.reason]}</p>
                {check.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {check.suggestions.map(s => (
                      <button key={s} type="button" onClick={() => { setManual(true); setSlug(s); }} className={chip(false)}><bdi dir="ltr">{s}</bdi></button>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          {manual && <button type="button" onClick={() => setManual(false)} className="mt-1 text-muted underline">{t.org.linkReset}</button>}
        </div>
      </Card>

      <Card>
        <p className="text-sm font-semibold">{t.play.title}</p>
        <div role="radiogroup" aria-label={t.play.title} className="mt-2 grid gap-2.5 sm:grid-cols-3">
          {(["social", "competition", "league"] as const).map(k => {
            const on = kind === k;
            return (
              <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setKind(k)}
                className={`rounded-2xl border-2 p-4 text-start transition ${on ? (k === "social" ? "border-[#0b8a4a] bg-ok-bg" : "border-blue bg-blue/5") : "border-ink/10 bg-white"}`}>
                <span className="flex items-center gap-2 font-bold">
                  <span className={`grid size-8 place-items-center rounded-full ${k === "social" ? "bg-[#0b8a4a] text-white" : "bg-blue text-white"}`}>
                    <Icon name={k === "social" ? "users" : "trophy"} className="size-4" />
                  </span>
                  {k === "social" ? t.play.social : k === "league" ? t.ev.league : t.ev.tournament}
                  {on && <Icon name="check" className="ms-auto size-5" />}
                </span>
                <span className="mt-2 block text-[13px] leading-snug text-muted">{k === "social" ? t.play.socialSub : k === "league" ? t.ev.leagueSub : t.ev.tournamentSub}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <p className="text-sm font-semibold">{t.org.when}</p>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {days.map(d => (
            <button key={ymd(d)} type="button" onClick={() => setDate(ymd(d))} className={chip(date === ymd(d))}>
              {new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long", day: "numeric", month: "short" }).format(d)}
            </button>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Field><input aria-label={t.org.date} type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          <Field><input aria-label={t.org.time} type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        </div>
        <label htmlFor="nEnd" className="mt-3 block text-sm font-semibold">{t.ev.ends}</label>
        <Field><input id="nEnd" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
      </Card>

      <Card>
        <p className="text-sm font-semibold">{t.place.title}</p>
        <VenuePicker venues={venues} value={place?.id ?? null} onChange={pickPlace} />
      </Card>

      {!social && <Card>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">{t.org.level}</p>
          <b className="num" dir="ltr">{levelMin.toFixed(1)} – {levelMax.toFixed(1)}</b>
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {LEVEL_GROUPS.map((g, i) => (
            <button key={i} type="button" onClick={() => { setMin(g.min); setMax(g.max); }} className={chip(levelGroupOn(i))}>{t.levels[i]!.name}</button>
          ))}
        </div>
        <label className="mt-3 block text-[13px] text-muted" htmlFor="nMin">{t.org.from} <bdi dir="ltr">{levelMin.toFixed(1)}</bdi></label>
        <input id="nMin" type="range" min={0} max={7} step={0.1} value={levelMin} dir="ltr" className="w-full accent-blue"
          onChange={e => { const v = Number(e.target.value); setMin(v); if (v > levelMax) setMax(v); }} />
        <label className="block text-[13px] text-muted" htmlFor="nMax">{t.org.to} <bdi dir="ltr">{levelMax.toFixed(1)}</bdi></label>
        <input id="nMax" type="range" min={0} max={7} step={0.1} value={levelMax} dir="ltr" className="w-full accent-blue"
          onChange={e => { const v = Number(e.target.value); setMax(v); if (v < levelMin) setMin(v); }} />
      </Card>}

      <Card>
        <p className="text-sm font-semibold">{t.org.teams}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[8, 12, 16, 24, 32].map(c => (
            <button key={c} type="button" onClick={() => setCapacity(c)} className={chip(capacity === c)}><bdi dir="ltr">{c}</bdi></button>
          ))}
        </div>
        {social && <p className="mt-2 text-[13px] text-muted">= {fill(t.play.socialSpots, { n: capacity * 2 })}</p>}
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-ok-bg px-3.5 py-3 text-sm text-[#0b5a30]">
          <Icon name="check" /> {fill(t.org.suggested, { f: t.format[suggestFormat(capacity)] })}
        </p>
        <p className="mt-4 text-sm font-semibold">{t.org.match}</p>
        <Seg value={matchFormat} onChange={setMatchFormat} options={[["oneSet", t.matchFormat.oneSet], ["bo3", t.matchFormat.bo3]]} />
        {!social && <>
          <p className="mt-4 text-sm font-semibold">{t.org.approval}</p>
          <Seg value={approvalMode} onChange={setApproval} options={[["auto", t.org.auto], ["manual", t.org.manual]]} />
          <p className="mt-2 text-[13px] text-muted">{approvalMode === "auto" ? t.org.autoHint : t.org.manualHint}</p>
        </>}
      </Card>

      <Card>
        <p className="text-sm font-semibold">{t.ev.signup}</p>
        {social && <>
          <p className="mt-3 text-sm font-semibold">{t.ev.socialEntry}</p>
          <Seg value={socialEntry} onChange={setSocialEntry} options={[["solo", t.ev.solo], ["pairs", t.ev.pairs], ["both", t.ev.both]]} />
          <p className="mt-2 text-[13px] text-muted">{socialEntry === "solo" ? t.ev.soloSub : socialEntry === "pairs" ? t.ev.pairsSub : t.ev.bothSub}</p>
        </>}
        <p className="mt-4 text-sm font-semibold">{t.ev.closes}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field><input aria-label={t.ev.closes} type="date" value={closeDate} max={date} onChange={e => setCloseDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          <Field><input aria-label={t.org.time} type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        </div>
        <p className="mt-2 text-[13px] text-muted">{t.ev.closesHint}</p>
        <label className="mt-4 flex items-start gap-3 rounded-2xl bg-ink/5 p-3.5">
          <input type="checkbox" checked={isPrivate} onChange={e => setPrivate(e.target.checked)} className="mt-1 size-5 accent-blue" />
          <span><b className="block text-sm">{t.ev.private}</b><span className="text-[13px] text-muted">{t.ev.privateSub}</span></span>
        </label>
      </Card>

      {!social && (
        <Card>
          <label htmlFor="nRules" className="flex items-center gap-2 text-sm font-semibold"><Icon name="rules" className="size-4" /> {t.rules.title}</label>
          <p className="mt-1 text-[13px] text-muted">{t.rules.hint}</p>
          <textarea id="nRules" value={rules} maxLength={RULES_MAX} rows={9} onChange={e => setRules(e.target.value)}
            className="mt-2 w-full resize-y rounded-2xl border border-ink/10 bg-white p-3.5 text-[15px] leading-relaxed outline-none focus:border-blue" />
          {rules !== defaultRules(t.locale) && (
            <button type="button" onClick={() => setRules(defaultRules(t.locale))} className="mt-1 text-sm font-semibold text-blue underline">{t.rules.reset}</button>
          )}
        </Card>
      )}

      <Card>
        <ShareMessageField id="nShare" title={t.shareMsg.title} sub={t.shareMsg.hint} value={shareMessage} onChange={setShareMessage}
          keys={social ? TEMPLATE_PLACEHOLDERS.announce.filter(k => k !== "level") : TEMPLATE_PLACEHOLDERS.announce} sample={{
            name: name || "…", date: fmtDay(new Date(startsAt), t.locale), time: fmtTime(new Date(startsAt), t.locale), venue: place?.name || "…",
            level: `${levelMin.toFixed(1)}–${levelMax.toFixed(1)}`, places: "…", link: `${SITE}/t/${slug || "…"}`,
          }} />
      </Card>

      <Card>
        <p className="text-sm font-semibold">{t.org.cover}</p>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.org.cover}>
          {place?.photoUrl && (
            <button type="button" role="radio" aria-checked={cover === -1} onClick={() => setCover(-1)}
              className={`relative aspect-[4/3] overflow-hidden rounded-2xl ring-offset-2 ${cover === -1 ? "ring-4 ring-blue" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={place.photoUrl} alt="" className="size-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-ink/60 px-2 py-1 text-[11px] font-semibold text-white">{t.place.courtPhoto}</span>
              {cover === -1 && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
            </button>
          )}
          {covers.map((src, i) => (
            <button key={src} type="button" role="radio" aria-checked={cover === i} onClick={() => setCover(i)}
              className={`relative aspect-[4/3] overflow-hidden rounded-2xl ring-offset-2 ${cover === i ? "ring-4 ring-blue" : ""}`}>
              <Image src={src} alt="" fill sizes="200px" className="object-cover" />
              {cover === i && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="mt-4 text-sm font-semibold text-blue underline">{t.org.more}</button>
        {more && (
          <div className="mt-2 flex flex-col gap-2">
            {!social && <>
            <label htmlFor="cap" className="text-sm font-semibold">{t.org.teamCap} <bdi dir="ltr" className="text-muted">{teamCap?.toFixed(1) ?? t.org.noCap}</bdi></label>
            <input id="cap" type="range" min={0} max={14} step={0.1} value={teamCap ?? 14} dir="ltr" className="w-full accent-blue"
              onChange={e => { const v = Number(e.target.value); setTeamCap(v >= 14 ? null : v); }} />
            </>}
            <label htmlFor="nCat" className="mt-2 text-sm font-semibold">{t.ev.category}</label>
            <Field><input id="nCat" maxLength={30} placeholder={t.ev.categoryPh} value={category} onChange={e => setCategory(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
            <label htmlFor="nCourts" className="mt-2 text-sm font-semibold">{t.ev.courts}</label>
            <Field><input id="nCourts" maxLength={200} placeholder={t.ev.courtsPh} value={courtsText} onChange={e => setCourtsText(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
            <label htmlFor="prize" className="mt-2 text-sm font-semibold">{t.org.prize}</label>
            <Field><input id="prize" maxLength={120} placeholder={t.org.prizePh} value={prize} onChange={e => setPrize(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" /></Field>
          </div>
        )}
      </Card>

      {error && <p role="alert" className="text-center text-sm font-semibold text-[#c42a43]">{error}</p>}
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] md:static md:p-0">
        <div className="glass mx-auto max-w-[480px] rounded-full p-2 md:max-w-none md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={() => submit(true)} className="btn btn-ghost mt-4 flex-none disabled:opacity-50">{t.ev.draft}</button>
            <div className="flex-1"><Primary pending={pending}>{t.ev.publish}</Primary></div>
          </div>
        </div>
      </div>
    </form>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <section className="glass rounded-[26px] p-5">{children}</section>;
}

function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="radiogroup" className="mt-2 flex gap-1.5 rounded-full bg-ink/5 p-1">
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}
          className={`flex-1 rounded-full px-2 py-2.5 text-sm font-semibold ${value === k ? "bg-white text-ink shadow-[0_2px_8px_rgb(11_20_48/0.1)]" : "text-muted"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}
