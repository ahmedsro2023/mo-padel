"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideMatchAction } from "@/app/actions/admin";
import { useT } from "@/i18n/client";
import { Icon } from "@/components/ui";

/** Confirm or decline a match a player posted; after confirming, offer to tell them on WhatsApp. */
export function MatchDecision({ id, waUrl }: { id: string; waUrl: string | null }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<null | "yes" | "no">(null);
  const decide = (yes: boolean) => start(async () => {
    const r = await decideMatchAction(id, yes);
    if (r.ok) { setDone(yes ? "yes" : "no"); router.refresh(); }
  });
  if (done) return (
    <div className="flex items-center gap-2">
      <span className={`rounded-full px-3 py-1 text-xs font-bold ${done === "yes" ? "bg-neon text-ink" : "bg-[#fde7ea] text-[#c42a43]"}`}>{done === "yes" ? t.con.matchConfirmed : t.con.matchDeclined}</span>
      {done === "yes" && waUrl && <a href={waUrl} target="_blank" rel="noopener" className="btn btn-ghost btn-sm"><Icon name="wa" /> {t.con.tellPlayer}</a>}
    </div>
  );
  return (
    <div className="flex gap-2">
      <button type="button" disabled={pending} onClick={() => decide(true)} className="btn btn-neon btn-sm disabled:opacity-60"><Icon name="check" /> {t.con.confirmMatch}</button>
      <button type="button" disabled={pending} onClick={() => decide(false)} className="btn btn-ghost btn-sm disabled:opacity-60">{t.con.declineMatch}</button>
    </div>
  );
}
