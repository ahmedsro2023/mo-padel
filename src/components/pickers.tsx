"use client";

import { useT } from "@/i18n/client";
import { LEVEL_GROUPS, levelGroup } from "@/lib/levels";

type Side = "right" | "left" | "both";

/** Big number + group name, 0–7 slider, six group tiles (CLAUDE.md §3). */
export function LevelPicker({ value, onChange, id, compact }: { value: number; onChange: (v: number) => void; id: string; compact?: boolean }) {
  const t = useT();
  const g = levelGroup(value);
  return (
    <div className="glass rounded-[22px] p-3.5 !shadow-none">
      {!compact && (
        <div className="py-1 text-center" aria-live="polite">
          <div className="num bg-gradient-to-br from-blue via-[#5a7bff] to-[#8fbf00] bg-clip-text font-display text-6xl leading-none font-extrabold text-transparent" dir="ltr">
            {value.toFixed(1)}
          </div>
          <b className="mt-1.5 block font-display">{t.levels[g]!.name}</b>
          <span className="text-[13px] text-muted">{t.levels[g]!.desc}</span>
        </div>
      )}
      <input id={id} type="range" min={0} max={7} step={0.1} value={value} dir="ltr"
        onChange={e => onChange(Number(e.target.value))}
        aria-valuetext={`${value.toFixed(1)} ${t.levels[g]!.name}`}
        className="h-7 w-full accent-blue" />
      <div className="mt-2 grid grid-cols-3 gap-2">
        {LEVEL_GROUPS.map((lg, i) => {
          const mid = Math.round(((lg.min + Math.min(lg.max, lg.min + 0.9)) / 2) * 10) / 10;
          const on = g === i;
          return (
            <button key={i} type="button" aria-pressed={on} onClick={() => onChange(mid)}
              className={`rounded-2xl border-[1.5px] px-1 py-2.5 text-[13px] leading-tight font-semibold ${
                on ? "border-ink bg-ink text-white" : "border-ink/10 bg-white"}`}>
              {t.levels[i]!.name}
              <small className={`block text-[11px] font-medium ${on ? "text-white/70" : "text-muted"}`} dir="ltr">
                {lg.min.toFixed(1)}–{lg.max.toFixed(1)}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SidePicker({ value, onChange, label }: { value: Side; onChange: (v: Side) => void; label: string }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1.5 rounded-full bg-ink/5 p-1">
      {(["right", "left", "both"] as const).map(s => (
        <button key={s} type="button" role="radio" aria-checked={value === s} onClick={() => onChange(s)}
          className={`flex-1 rounded-full px-1.5 py-2.5 text-sm font-semibold ${
            value === s ? "bg-white text-ink shadow-[0_2px_8px_rgb(11_20_48/0.1)]" : "text-muted"}`}>
          {t.sides[s]}
        </button>
      ))}
    </div>
  );
}
