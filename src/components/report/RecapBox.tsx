"use client";

import { useState } from "react";
import { useT } from "@/i18n/client";

/** Editable recap made from the results; the organizer copies it for WhatsApp or Instagram. */
export function RecapBox({ text }: { text: string }) {
  const t = useT();
  const [value, setValue] = useState(text);
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <textarea aria-label={t.report.recap} value={value} onChange={e => setValue(e.target.value)} rows={9}
        className="w-full rounded-2xl border-[1.5px] border-ink/10 bg-white p-3.5 text-sm outline-none focus:border-blue" />
      <button type="button" className="btn btn-ink btn-sm mt-2" onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}>{copied ? t.report.copied : t.report.copy}</button>
    </div>
  );
}
