"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { loadExamplesAction, removeExamplesAction } from "@/app/actions/org";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";

/** Shows how much example content exists, with remove (confirmed in the page) and load again. */
export function ExamplesCard({ counts }: { counts: { tournaments: number; matches: number; players: number } }) {
  const t = useT();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const has = counts.tournaments + counts.matches + counts.players > 0;

  return (
    <section className="glass rounded-[26px] p-5">
      <h2 className="font-bold">{t.examplesAdmin.title}</h2>
      <p className="mt-1 text-sm text-muted">
        {has ? fill(t.examplesAdmin.counts, { t: counts.tournaments, m: counts.matches, p: counts.players }) : t.examplesAdmin.none}
      </p>
      {has ? (confirm ? (
        <div className="mt-3 rounded-2xl bg-warn-bg p-3.5 text-sm text-[#6b3d00]">
          <p>{t.examplesAdmin.confirm}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={pending} className="btn btn-ink btn-sm flex-1"
              onClick={() => start(async () => { await removeExamplesAction(); setConfirm(false); router.refresh(); })}>
              {pending ? "…" : t.examplesAdmin.yes}
            </button>
            <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={() => setConfirm(false)}>{t.my.cancel}</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="btn btn-ghost btn-sm mt-3 w-full">{t.examplesAdmin.remove}</button>
      )) : (
        <button type="button" disabled={pending} className="btn btn-ghost btn-sm mt-3 w-full"
          onClick={() => start(async () => { await loadExamplesAction(); router.refresh(); })}>
          {pending ? "…" : t.examplesAdmin.load}
        </button>
      )}
    </section>
  );
}
