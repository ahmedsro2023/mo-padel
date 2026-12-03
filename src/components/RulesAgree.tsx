"use client";

import { useId, useState } from "react";
import { useT } from "@/i18n/client";
import { Icon } from "./ui";

/** Competition sign-up: the organizer's rules, one tap to read, and the box players must tick. */
export function RulesAgree({ rules, checked, onChange }: { rules: string; checked: boolean; onChange: (v: boolean) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-3 rounded-[22px] border border-ink/10 bg-white p-3.5">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`${id}-r`}
        className="flex w-full items-center gap-2 text-sm font-semibold text-blue">
        <Icon name="rules" className="size-4" /> {t.rules.read}
        <Icon name="chevron" className={`ms-auto size-4 transition ${open ? "rotate-90" : "rtl:rotate-180"}`} />
      </button>
      {open && (
        <p id={`${id}-r`} className="mt-2 max-h-56 overflow-y-auto rounded-2xl bg-canvas p-3 text-[13px] leading-relaxed whitespace-pre-line">{rules}</p>
      )}
      <label className="mt-3 flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 size-5 flex-none accent-blue" />
        <span className="text-sm font-semibold">{t.rules.agree}</span>
      </label>
    </div>
  );
}
