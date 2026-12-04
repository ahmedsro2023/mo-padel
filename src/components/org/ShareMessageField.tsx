"use client";

import { useRef } from "react";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { fillTemplate, TEMPLATE_MAX } from "@/lib/links/templates";

/**
 * A WhatsApp message editor: tap a chip to insert a {placeholder}, see the message filled in live, or go back to the default.
 * Used for one event's message and for the organizer's templates.
 */
export function ShareMessageField({ id = "at-share", title, sub, value, onChange, keys, sample, placeholder }: {
  id?: string; title: string; sub?: string; value: string; onChange: (v: string) => void;
  keys: readonly string[]; sample: Record<string, string>; placeholder?: string;
}) {
  const t = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const label = (k: string) => (t.tpl.label as Record<string, string>)[k] ?? k;
  const desc = (k: string) => (t.tpl.desc as Record<string, string>)[k] ?? k;
  const insert = (key: string) => {
    const el = ref.current;
    const tag = `{${key}}`;
    const a = el?.selectionStart ?? value.length, b = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, a) + tag + value.slice(b));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + tag.length, a + tag.length); });
  };
  const over = value.length > TEMPLATE_MAX;
  const preview = value.trim() ? fillTemplate(value.trim(), sample) : "";

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">{title}</label>
        {value && <button type="button" onClick={() => onChange("")} className="text-[13px] font-semibold text-blue">{t.tpl.reset}</button>}
      </div>
      {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      <p className="mt-1 text-[13px] text-muted">{t.tpl.hint}</p>
      <div className="mt-2 flex flex-wrap gap-1.5" dir="ltr">
        {keys.map(k => (
          <button key={k} type="button" onClick={() => insert(k)} title={desc(k)}
            className="rounded-full border border-ink/10 bg-white px-3 py-1 text-[13px] font-semibold hover:border-blue">
            {`{${k}}`} <span className="text-muted" dir="auto">{label(k)}</span>
          </button>
        ))}
      </div>
      <textarea id={id} ref={ref} rows={5} value={value} placeholder={placeholder ?? t.shareMsg.ph} onChange={e => onChange(e.target.value)}
        className="mt-3 w-full rounded-[18px] border-[1.5px] border-ink/10 bg-white p-3.5 text-sm outline-none focus:border-blue" />
      <p className={`num mt-1 text-xs ${over ? "font-semibold text-[#c42a43]" : "text-muted"}`} dir="ltr">
        {over ? fill(t.tpl.tooLong, { n: TEMPLATE_MAX }) : fill(t.tpl.count, { n: value.length, max: TEMPLATE_MAX })}
      </p>
      <div className="mt-2">
        <p className="text-[13px] font-semibold text-muted">{t.tpl.preview}</p>
        {preview
          ? <pre className="mt-1 max-h-60 overflow-auto rounded-2xl bg-[#dcf8c6] p-3.5 font-[inherit] text-sm whitespace-pre-wrap">{preview}</pre>
          : <p className="mt-1 text-[13px] text-muted">{t.tpl.usingDefault}</p>}
      </div>
    </div>
  );
}
