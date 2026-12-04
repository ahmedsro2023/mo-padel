import type { ReactNode } from "react";

/**
 * Shared pieces for the create flows (event and open match) on the navy identity:
 * numbered steps, lime chips and segments, and the 0–7 level rail used in the form and its live preview.
 */

/** One numbered step of a create flow. The steps are a real sequence, so the number carries meaning. */
export function Step({ n, title, hint, aside, children }: { n: number; title: string; hint?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[24px] border border-white/10 bg-[#0b2150] p-5 md:p-6">
      <header className="mb-4 flex items-start gap-3">
        <span className="num grid size-8 flex-none place-items-center rounded-full bg-neon font-display text-sm font-bold text-ink" dir="ltr">{n}</span>
        <div className="min-w-0 pt-1">
          <h2 className="font-display text-[15px] leading-tight font-bold">{title}</h2>
          {(hint || aside) && <p className="mt-1 text-[13px] text-white/60">{hint}{aside}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export const chip = (on: boolean) =>
  `flex-none rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
    on ? "border-neon bg-neon text-ink" : "border-white/15 bg-white/[.04] text-white hover:bg-white/10"}`;

export const label = "block text-sm font-semibold text-white";
export const soft = "text-[13px] text-white/60";

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="radiogroup" className="mt-2 flex gap-1 rounded-full border border-white/10 bg-white/[.04] p-1">
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}
          className={`flex-1 rounded-full px-2 py-2.5 text-sm font-semibold transition-colors ${value === k ? "bg-neon text-ink" : "text-white/70 hover:text-white"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** The level scale as a court-blue track with the chosen band in lime. `any` lights the whole rail. */
export function LevelRail({ lo, hi, any = false, compact = false }: { lo: number; hi: number; any?: boolean; compact?: boolean }) {
  const a = any ? 0 : lo, b = any ? 7 : hi;
  return (
    <div dir="ltr" aria-hidden>
      <div className={`relative rounded-full bg-blue/40 ${compact ? "h-2" : "h-3"}`}>
        {[1, 2, 3, 4, 5, 6].map(i => <span key={i} className="absolute top-0 h-full w-px bg-[#061638]/60" style={{ left: `${(i / 7) * 100}%` }} />)}
        <span className="absolute top-0 h-full rounded-full bg-neon shadow-[0_0_14px_rgb(214_255_46/.55)]"
          style={{ left: `${(a / 7) * 100}%`, width: `${Math.max(2.5, ((b - a) / 7) * 100)}%` }} />
      </div>
      {!compact && (
        <div className="mt-1.5 flex justify-between text-[11px] text-white/45">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <span key={i} className="num">{i}</span>)}
        </div>
      )}
    </div>
  );
}

/** Two range thumbs for a level band, styled for the navy panels. */
export function LevelRange({ lo, hi, setLo, setHi, fromLabel, toLabel }: {
  lo: number; hi: number; setLo: (v: number) => void; setHi: (v: number) => void; fromLabel: string; toLabel: string;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className={soft}>{fromLabel} <b className="num text-white" dir="ltr">{lo.toFixed(1)}</b></span>
        <input type="range" min={0} max={7} step={0.1} value={lo} dir="ltr" className="mt-1 w-full accent-neon"
          onChange={e => { const v = Number(e.target.value); setLo(v); if (v > hi) setHi(v); }} />
      </label>
      <label className="block">
        <span className={soft}>{toLabel} <b className="num text-white" dir="ltr">{hi.toFixed(1)}</b></span>
        <input type="range" min={0} max={7} step={0.1} value={hi} dir="ltr" className="mt-1 w-full accent-neon"
          onChange={e => { const v = Number(e.target.value); setHi(v); if (v < lo) setLo(v); }} />
      </label>
    </div>
  );
}

/** The date as a ticket stub: big day number over the month. */
export function DateStub({ day, month, time }: { day: string; month: string; time?: string }) {
  return (
    <span className="grid w-[72px] flex-none place-items-center rounded-2xl bg-neon py-2.5 text-ink">
      <b className="num font-display text-[28px] leading-none" dir="ltr">{day}</b>
      <span className="text-[12px] font-bold">{month}</span>
      {time && <span className="num mt-0.5 text-[11px] font-semibold opacity-75" dir="ltr">{time}</span>}
    </span>
  );
}
