"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { whatsappShareUrl } from "@/lib/links/share";
import { Icon } from "./ui";

/** Copy (+ WhatsApp unless copyOnly). Falls back to a prompt with the link when the clipboard is refused. */
export function ShareActions({ url, text, copyOnly, dark }: {
  url: string; text: string; title?: string; variant?: "icons"; copyOnly?: boolean; dark?: boolean;
}) {
  const t = useT();
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setToast(t.share.copied);
      navigator.vibrate?.(10);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 2200);
    } catch {
      window.prompt(t.share.copyFallback, url);
    }
  };
  const btn = `grid size-11 place-items-center rounded-full ${dark ? "bg-white/15 text-white backdrop-blur-md" : "btn-ghost"}`;

  return (
    <div className="flex gap-2">
      <button type="button" onClick={copy} aria-label={t.share.copy} className={btn}><Icon name="copy" /></button>
      {!copyOnly && (
        <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" aria-label={t.share.whatsapp} className={btn}><Icon name="wa" /></a>
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
        {toast && <div className="glass-dark rounded-full px-5 py-3 text-sm font-semibold">{toast}</div>}
      </div>
    </div>
  );
}
