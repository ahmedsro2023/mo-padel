"use client";

import { useState } from "react";
import type { ProfileDraft } from "@/app/actions/auth";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { ApplySheet, type SheetTournament } from "./ApplySheet";

/**
 * The sign-up entry point: a sticky card on desktop, a bottom bar on phones.
 * The sheet stays mounted after applying, so its "done" step survives the page refresh.
 */
export function TournamentActions({ tournament, me, canApply, example, applied, placesLeft, url, text, channelKey }: {
  tournament: SheetTournament;
  me: ProfileDraft | null;
  canApply: boolean;
  example?: boolean;
  applied: boolean;
  placesLeft: number;
  url: string;
  text: string;
  channelKey: string | null;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = me ? fill(t.apply.ctaAs, { name: me.name.split(" ")[0]! }) : t.apply.cta;
  const showApply = canApply && !applied && !example;
  const showExample = !!example && !applied;

  return (
    <>
      {/* desktop */}
      <div className="glass hidden rounded-[26px] p-5 md:block">
        <p className="text-sm text-muted"><b className="num font-display text-3xl text-ink" dir="ltr">{placesLeft}</b> {t.t.placesLeft}</p>
        {showApply && <button type="button" onClick={() => setOpen(true)} className="btn btn-neon mt-4 w-full">{label}</button>}
        {showApply && placesLeft <= 0 && tournament.playType !== "social" && <p className="mt-2 text-xs font-semibold text-muted">{t.apply.waitlistNote}</p>}
        {showExample && (
          <>
            <button type="button" disabled className="btn btn-neon mt-4 w-full">{label}</button>
            <p className="mt-2 text-xs font-semibold text-muted">{t.example.tournament}</p>
          </>
        )}
      </div>

      {/* phone */}
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden">
        <div className="glass mx-auto flex max-w-[480px] items-center gap-2 rounded-full p-2">
          <div className="px-2.5 leading-tight">
            <b className="num font-display text-lg" dir="ltr">{placesLeft}</b><br />
            <small className="text-muted">{t.t.placesLeft}</small>
          </div>
          {showApply ? (
            <button type="button" onClick={() => setOpen(true)} className="btn btn-neon min-w-0 flex-1 truncate">{label}</button>
          ) : showExample ? (
            <button type="button" disabled title={t.example.tournament} className="btn btn-neon min-w-0 flex-1 truncate">{label}</button>
          ) : (
            <span className="flex-1 truncate text-center text-sm font-semibold">{applied ? t.my.applied : t.apply.err.not_open}</span>
          )}
        </div>
      </div>

      {canApply && !example && (
        <ApplySheet open={open} onClose={() => setOpen(false)} me={me} tournament={tournament} channelKey={channelKey} />
      )}
    </>
  );
}
