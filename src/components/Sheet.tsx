"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Bottom sheet over the current page, so the player never feels they left the tournament. */
export function Sheet({ open, onClose, label, stepKey, children }: {
  open: boolean; onClose: () => void; label: string; stepKey?: string; children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  // callers pass inline closures; keep the latest in a ref so re-renders don't reset the sheet or steal focus
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const id = requestAnimationFrame(() => setShown(true));
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(id);
      setShown(false);
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);

  // focus the step's first field when the sheet opens and on every step change
  useEffect(() => {
    if (!shown) return;
    const el = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current;
    el?.focus({ preventScroll: true });
  }, [shown, stepKey]);

  if (!open || !mounted) return null;
  // portal to body: outside the dark .site scope so the sheet keeps the light theme
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div onClick={onClose} aria-hidden="true"
        className={`absolute inset-0 bg-ink/35 transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        className={`absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto rounded-t-[32px] bg-[#fafbff] text-ink px-5 pt-2.5 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-[0_-20px_50px_-20px_rgb(10_26_92/0.4)] outline-none transition-transform duration-300 ease-[cubic-bezier(.2,.9,.3,1)] ${shown ? "translate-y-0" : "translate-y-full"}`}>
        <div className="mx-auto mb-3.5 h-[5px] w-11 rounded-full bg-ink/20" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Steps({ total, current }: { total: number; current: number }) {
  return (
    <div className="mb-4 flex gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={`h-1 flex-1 rounded-full ${i <= current ? "bg-blue" : "bg-ink/10"}`} />
      ))}
    </div>
  );
}
