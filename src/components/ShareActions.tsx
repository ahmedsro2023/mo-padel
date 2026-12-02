"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { whatsappShareUrl } from "@/lib/links/share";
import { Icon } from "./ui";

interface Props {
  url: string;
  text: string;
  title: string;
  variant: "icons" | "bar";
  placesLeft?: number;
}

/** Copy, WhatsApp and native share. Copy falls back to a selectable field when the clipboard is refused. */
export function ShareActions({ url, text, title, variant, placesLeft }: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2200);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      flash(t.share.copied);
      navigator.vibrate?.(10);
    } catch {
      window.prompt(t.share.copyFallback, url);
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text: text.replace(url, "").trim(), url });
    } catch {
      /* user closed the sheet */
    }
  };

  const toastEl = (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(110px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      {toast && <div className="glass-dark rounded-full px-5 py-3 text-sm font-semibold">{toast}</div>}
    </div>
  );

  if (variant === "icons") {
    return (
      <div className="flex gap-2">
        <button type="button" onClick={copy} aria-label={t.share.copy} className="btn-ghost grid size-11 place-items-center rounded-full">
          <Icon name="copy" />
        </button>
        <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" aria-label={t.share.whatsapp} className="btn-ghost grid size-11 place-items-center rounded-full">
          <Icon name="wa" />
        </a>
        {toastEl}
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-[480px] px-3 pb-3">
          <div className="glass flex items-center gap-2 rounded-full p-2.5">
            {placesLeft !== undefined && (
              <div className="px-2.5 leading-tight">
                <b className="num font-display text-lg" dir="ltr">{placesLeft}</b>
                <br /><small className="text-muted">{t.t.placesLeft}</small>
              </div>
            )}
            <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" className="btn btn-neon flex-1">
              <Icon name="wa" /> {t.share.whatsapp}
            </a>
            <button type="button" onClick={canShare ? nativeShare : copy} aria-label={canShare ? t.share.share : t.share.copy}
              className="btn btn-ink size-[52px] !p-0">
              <Icon name={canShare ? "share" : "copy"} />
            </button>
          </div>
        </div>
      </div>
      {toastEl}
    </>
  );
}
