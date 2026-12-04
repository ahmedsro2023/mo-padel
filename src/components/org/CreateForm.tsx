"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkSlugAction, createTournament, suggestSlug, type CreateDraft } from "@/app/actions/org";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { LEVEL_GROUPS } from "@/lib/levels";
import type { SlugCheck } from "@/lib/links/slug";
import { suggestFormat } from "@/lib/validation";
import { Field } from "../auth/LoginFlow";
import { Icon } from "../ui";
import { VenuePicker } from "./VenuePicker";
import { defaultRules, RULES_MAX } from "@/content/padel-rules";
import type { Venue } from "@/lib/data/venues";
import { intlLocale, UTC_OFFSET } from "@/lib/region";
import { ShareMessageField } from "./ShareMessageField";
import { chip, DateStub, label, LevelRail, LevelRange, Seg, soft, Step } from "./FormKit";
import { dayOfMonth, shortMonth } from "@/components/format";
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
  const [extraIds, setExtraIds] = useState<string[]>([]);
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
        league: kind === "league", description, isPrivate, category, socialEntry, draft, shareMessage, extraVenueIds: extraIds.filter(id => id !== place.id),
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

  // levels: pick one or several neighbouring groups; the band runs from the lowest to the highest picked
  const groupsOn = LEVEL_GROUPS.map(g => g.min >= levelMin - 0.001 && g.max <= levelMax + 0.001);
  const toggleGroup = (i: number) => {
    const on = groupsOn.map((x, k) => x ? k : -1).filter(k => k >= 0);
    let lo: number, hi: number;
    if (!groupsOn[i]) { lo = Math.min(i, ...on); hi = Math.max(i, ...on); }
    else if (on.length === 1) return;
    else if (i === on[0]) { lo = i + 1; hi = on.at(-1)!; }
    else if (i === on.at(-1)) { lo = on[0]!; hi = i - 1; }
    else { lo = hi = i; }
    setMin(LEVEL_GROUPS[lo]!.min); setMax(LEVEL_GROUPS[hi]!.max);
  };
  const allPlaces = place && !venues.some(v => v.id === place.id) ? [...venues, place] : venues;
  const otherPlaces = allPlaces.filter(v => v.id !== place?.id);
  const when = new Date(startsAt);
  const coverSrc = cover === -1 && place?.photoUrl ? place.photoUrl : covers[cover] ?? covers[0]!;
  const kindName = social ? t.play.social : kind === "league" ? t.ev.league : t.ev.tournament;
  let n = 0;
  const next = () => ++n;
  const input = "min-w-0 flex-1 bg-transparent py-3.5 outline-none";

  return (
    <form noValidate onSubmit={e => { e.preventDefault(); submit(false); }}
      className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:pb-0">
      <div className="flex min-w-0 flex-col gap-4">
        <Step n={next()} title={t.mk.basics}>
          <label htmlFor="nName" className={label}>{t.org.name}</label>
          <Field>
            <input id="nName" autoFocus maxLength={60} placeholder={t.org.namePh} value={name} onChange={e => setName(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
          </Field>
          <label htmlFor="nDesc" className={`mt-4 ${label}`}>{t.ev.description}</label>
          <textarea id="nDesc" value={description} maxLength={1500} rows={3} placeholder={t.ev.descriptionPh} onChange={e => setDescription(e.target.value)}
            className="mt-3 w-full resize-y rounded-[18px] border-[1.5px] border-transparent bg-white p-3.5 text-[15px] leading-relaxed outline-none focus:border-blue" />
          <label htmlFor="nSlug" className={`mt-4 ${label}`}>{t.org.link}</label>
          <Field ltr>
            <span className="font-semibold text-muted">mopadel.app/t/</span>
            <input id="nSlug" value={slug} maxLength={32} placeholder="cup-sheikh-zayed-dec" autoCapitalize="off" spellCheck={false} inputMode="url"
              onChange={e => { setManual(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-")); }}
              className="min-w-0 flex-1 bg-transparent py-3.5 text-[16px] font-semibold text-deep outline-none" />
          </Field>
          <div aria-live="polite" className="mt-2 text-[13px]">
            {!slug ? <p className="text-white/60">{t.org.linkHint}</p>
              : check?.ok ? <p className="flex items-center gap-1 font-semibold text-neon"><Icon name="check" className="size-4" /> {t.org.linkFree}{manual ? "" : ` · ${t.org.linkAuto}`}</p>
              : check ? (
                <div>
                  <p className="font-semibold text-[#ff8a9b]">{t.org.slugErr[check.reason]}</p>
                  {check.suggestions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {check.suggestions.map(x => (
                        <button key={x} type="button" onClick={() => { setManual(true); setSlug(x); }} className={chip(false)}><bdi dir="ltr">{x}</bdi></button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            {manual && <button type="button" onClick={() => setManual(false)} className="mt-1 text-white/60 underline">{t.org.linkReset}</button>}
          </div>
        </Step>

        <Step n={next()} title={t.play.title}>
          <div role="radiogroup" aria-label={t.play.title} className="grid gap-2.5 sm:grid-cols-3">
            {(["social", "competition", "league"] as const).map(k => {
              const on = kind === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setKind(k)}
                  className={`rounded-[20px] border p-4 text-start transition-colors ${on ? "border-neon bg-neon text-ink" : "border-white/12 bg-white/[.04] text-white hover:bg-white/[.08]"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <span className={`grid size-8 place-items-center rounded-full ${on ? "bg-ink text-neon" : "bg-blue text-white"}`}>
                      <Icon name={k === "social" ? "users" : k === "league" ? "chart" : "trophy"} className="size-4" />
                    </span>
                    {k === "social" ? t.play.social : k === "league" ? t.ev.league : t.ev.tournament}
                  </span>
                  <span className={`mt-2 block text-[13px] leading-snug ${on ? "text-ink/75" : "text-white/60"}`}>{k === "social" ? t.play.socialSub : k === "league" ? t.ev.leagueSub : t.ev.tournamentSub}</span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step n={next()} title={t.org.when}>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {days.map(d => (
              <button key={ymd(d)} type="button" onClick={() => setDate(ymd(d))} className={chip(date === ymd(d))}>
                {new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long", day: "numeric", month: "short" }).format(d)}
              </button>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field><input aria-label={t.org.date} type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
            <Field><input aria-label={t.org.time} type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
            <div className="col-span-2 sm:col-span-1">
              <Field><span className="text-[13px] font-semibold text-muted">{t.ev.ends}</span><input aria-label={t.ev.ends} type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
            </div>
          </div>
        </Step>

        <Step n={next()} title={t.place.title}>
          <VenuePicker venues={venues} value={place?.id ?? null} onChange={pickPlace} />
          {place && otherPlaces.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className={label}>{t.mk.morePlaces}</p>
              <p className={`mt-1 ${soft}`}>{t.mk.morePlacesHint}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {otherPlaces.map(v => {
                  const on = extraIds.includes(v.id);
                  return (
                    <button key={v.id} type="button" aria-pressed={on} onClick={() => setExtraIds(on ? extraIds.filter(x => x !== v.id) : [...extraIds, v.id])} className={chip(on)}>
                      <Icon name={on ? "check" : "plus"} className="-ms-1 me-1 inline size-4" />{v.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Step>

        {!social && (
          <Step n={next()} title={t.org.level} hint={<>{t.mk.levelsHint} · </>} aside={<b className="num text-white" dir="ltr">{levelMin.toFixed(1)} – {levelMax.toFixed(1)}</b>}>
            <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
              {LEVEL_GROUPS.map((g, i) => (
                <button key={i} type="button" aria-pressed={groupsOn[i]} onClick={() => toggleGroup(i)} className={chip(!!groupsOn[i])}>
                  {groupsOn[i] && <Icon name="check" className="-ms-1 me-1 inline size-4" />}{t.levels[i]!.name}
                </button>
              ))}
            </div>
            <LevelRail lo={levelMin} hi={levelMax} />
            <LevelRange lo={levelMin} hi={levelMax} setLo={setMin} setHi={setMax} fromLabel={t.org.from} toLabel={t.org.to} />
          </Step>
        )}

        <Step n={next()} title={t.org.teams}>
          <div className="flex flex-wrap gap-2">
            {[8, 12, 16, 24, 32].map(c => (
              <button key={c} type="button" onClick={() => setCapacity(c)} className={chip(capacity === c)}><bdi dir="ltr">{c}</bdi></button>
            ))}
          </div>
          {social && <p className={`mt-2 ${soft}`}>= {fill(t.play.socialSpots, { n: capacity * 2 })}</p>}
          <p className="mt-3 flex items-center gap-2 rounded-2xl border border-neon/30 bg-neon/10 px-3.5 py-3 text-sm text-neon">
            <Icon name="check" /> {fill(t.org.suggested, { f: t.format[suggestFormat(capacity)] })}
          </p>
          <p className={`mt-5 ${label}`}>{t.org.match}</p>
          <Seg value={matchFormat} onChange={setMatchFormat} options={[["oneSet", t.matchFormat.oneSet], ["bo3", t.matchFormat.bo3]]} />
          {!social && <>
            <p className={`mt-5 ${label}`}>{t.org.approval}</p>
            <Seg value={approvalMode} onChange={setApproval} options={[["auto", t.org.auto], ["manual", t.org.manual]]} />
            <p className={`mt-2 ${soft}`}>{approvalMode === "auto" ? t.org.autoHint : t.org.manualHint}</p>
          </>}
        </Step>

        <Step n={next()} title={t.ev.signup}>
          {social && <>
            <p className={label}>{t.ev.socialEntry}</p>
            <Seg value={socialEntry} onChange={setSocialEntry} options={[["solo", t.ev.solo], ["pairs", t.ev.pairs], ["both", t.ev.both]]} />
            <p className={`mt-2 mb-5 ${soft}`}>{socialEntry === "solo" ? t.ev.soloSub : socialEntry === "pairs" ? t.ev.pairsSub : t.ev.bothSub}</p>
          </>}
          <p className={label}>{t.ev.closes}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field><input aria-label={t.ev.closes} type="date" value={closeDate} max={date} onChange={e => setCloseDate(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
            <Field><input aria-label={t.org.time} type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
          </div>
          <p className={`mt-2 ${soft}`}>{t.ev.closesHint}</p>
          <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-3.5">
            <input type="checkbox" checked={isPrivate} onChange={e => setPrivate(e.target.checked)} className="mt-1 size-5 accent-neon" />
            <span><b className="block text-sm">{t.ev.private}</b><span className={soft}>{t.ev.privateSub}</span></span>
          </label>
        </Step>

        {!social && (
          <Step n={next()} title={t.rules.title} hint={t.rules.hint}>
            <textarea id="nRules" aria-label={t.rules.title} value={rules} maxLength={RULES_MAX} rows={8} onChange={e => setRules(e.target.value)}
              className="w-full resize-y rounded-[18px] border-[1.5px] border-transparent bg-white p-3.5 text-[15px] leading-relaxed outline-none focus:border-blue" />
            {rules !== defaultRules(t.locale) && (
              <button type="button" onClick={() => setRules(defaultRules(t.locale))} className="mt-2 text-sm font-semibold text-neon underline">{t.rules.reset}</button>
            )}
          </Step>
        )}

        <Step n={next()} title={t.shareMsg.title}>
          <div className="rounded-[20px] bg-white p-4 text-ink">
            <ShareMessageField id="nShare" title={t.shareMsg.title} sub={t.shareMsg.hint} value={shareMessage} onChange={setShareMessage}
              keys={social ? TEMPLATE_PLACEHOLDERS.announce.filter(k => k !== "level") : TEMPLATE_PLACEHOLDERS.announce} sample={{
                name: name || "…", date: fmtDay(when, t.locale), time: fmtTime(when, t.locale), venue: place?.name || "…",
                level: `${levelMin.toFixed(1)}–${levelMax.toFixed(1)}`, places: "…", link: `${SITE}/t/${slug || "…"}`,
              }} />
          </div>
        </Step>

        <Step n={next()} title={t.org.cover}>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.org.cover}>
            {place?.photoUrl && (
              <button type="button" role="radio" aria-checked={cover === -1} onClick={() => setCover(-1)}
                className={`relative aspect-[4/3] overflow-hidden rounded-2xl ring-offset-2 ring-offset-[#0b2150] ${cover === -1 ? "ring-4 ring-neon" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={place.photoUrl} alt="" className="size-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-[#061638]/70 px-2 py-1 text-[11px] font-semibold text-white">{t.place.courtPhoto}</span>
                {cover === -1 && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
              </button>
            )}
            {covers.map((src, i) => (
              <button key={src} type="button" role="radio" aria-checked={cover === i} onClick={() => setCover(i)}
                className={`relative aspect-[4/3] overflow-hidden rounded-2xl ring-offset-2 ring-offset-[#0b2150] ${cover === i ? "ring-4 ring-neon" : ""}`}>
                <Image src={src} alt="" fill sizes="200px" className="object-cover" />
                {cover === i && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="mt-4 flex items-center gap-1 text-sm font-semibold text-neon">
            <Icon name="plus" className={`size-4 transition-transform ${more ? "rotate-45" : ""}`} /> {t.org.more}
          </button>
          {more && (
            <div className="mt-3 flex flex-col gap-1">
              {!social && <>
                <label htmlFor="cap" className={label}>{t.org.teamCap} <bdi dir="ltr" className="text-white/60">{teamCap?.toFixed(1) ?? t.org.noCap}</bdi></label>
                <input id="cap" type="range" min={0} max={14} step={0.1} value={teamCap ?? 14} dir="ltr" className="w-full accent-neon"
                  onChange={e => { const v = Number(e.target.value); setTeamCap(v >= 14 ? null : v); }} />
              </>}
              <label htmlFor="nCat" className={`mt-3 ${label}`}>{t.ev.category}</label>
              <Field><input id="nCat" maxLength={30} placeholder={t.ev.categoryPh} value={category} onChange={e => setCategory(e.target.value)} className={input} /></Field>
              <label htmlFor="nCourts" className={`mt-3 ${label}`}>{t.ev.courts}</label>
              <Field><input id="nCourts" maxLength={200} placeholder={t.ev.courtsPh} value={courtsText} onChange={e => setCourtsText(e.target.value)} className={input} /></Field>
              <label htmlFor="prize" className={`mt-3 ${label}`}>{t.org.prize}</label>
              <Field><input id="prize" maxLength={120} placeholder={t.org.prizePh} value={prize} onChange={e => setPrize(e.target.value)} className={input} /></Field>
            </div>
          )}
        </Step>
      </div>

      {/* live preview: the poster players will see, built as you type */}
      <aside className="flex flex-col gap-3 lg:sticky lg:top-6">
        <p className="hidden text-[13px] font-semibold text-white/60 lg:block">{t.mk.preview}</p>
        <div className="hidden overflow-hidden rounded-[26px] bg-[#0b2150] ring-1 ring-white/10 lg:block">
          <div className="relative aspect-[16/10]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverSrc} alt="" className="size-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b2150] via-[#0b2150]/30 to-transparent" />
            <span className="tag absolute start-4 top-4">{kindName}</span>
          </div>
          <div className="-mt-10 relative px-5 pb-5">
            <div className="flex items-end gap-3">
              <DateStub day={dayOfMonth(when)} month={shortMonth(when, t.locale)} time={fmtTime(when, t.locale)} />
              <h3 className="min-w-0 flex-1 pb-1 font-display text-xl leading-tight font-bold break-words">{name.trim() || t.mk.untitled}{category && <span className="block text-sm text-white/60">{category}</span>}</h3>
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-white/80"><Icon name="pin" className="size-4 text-neon" /> {place?.name ?? "…"}</p>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-white/80"><Icon name="users" className="size-4 text-neon" /> {social ? fill(t.play.socialSpots, { n: capacity * 2 }) : fill(t.mk.teams, { n: capacity })}</p>
            {!social && (
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[12px] text-white/60"><span>{t.org.level}</span><b className="num text-white" dir="ltr">{levelMin.toFixed(1)} – {levelMax.toFixed(1)}</b></div>
                <LevelRail lo={levelMin} hi={levelMax} compact />
              </div>
            )}
            {slug && <p className="num mt-4 truncate text-[12px] text-white/45" dir="ltr">mopadel.app/t/{slug}</p>}
          </div>
        </div>

        {error && <p role="alert" className="rounded-2xl bg-[#c42a43] px-4 py-3 text-center text-sm font-semibold text-white">{error}</p>}
        <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] lg:static lg:p-0">
          <div className="mx-auto flex max-w-[480px] gap-2 rounded-full border border-white/10 bg-[#04102b]/95 p-2 backdrop-blur lg:max-w-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
            <button type="button" disabled={pending} onClick={() => submit(true)} className="btn flex-none bg-white/10 text-white hover:bg-white/15 disabled:opacity-50">{t.ev.draft}</button>
            <button type="submit" disabled={pending} className="btn btn-neon flex-1 disabled:opacity-60">{pending ? "…" : t.ev.publish}</button>
          </div>
        </div>
      </aside>
    </form>
  );
}
