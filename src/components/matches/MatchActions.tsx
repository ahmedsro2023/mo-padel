"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimAction, holdAction, joinAction, leaveAction, previewJoin, type PreviewResult } from "@/app/actions/matches";
import type { ProfileDraft } from "@/app/actions/auth";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { seatSide, type SeatKey } from "@/lib/matches/engine";
import { whatsappShareUrl } from "@/lib/links/share";
import { AuthFlow } from "../auth/AuthFlow";
import { Sheet } from "../Sheet";
import { Icon } from "../ui";
import { Court, type SeatView } from "./Court";
import { intlLocale, TZ } from "@/lib/region";

interface Props {
  matchId: string;
  /** example matches: no join, hold or claim */
  example?: boolean;
  matchUrl: string;
  me: ProfileDraft | null;
  mySeat: SeatKey | null;
  myHold: { token: string; expiresAt: string } | null;
  partnerSeatOpen: boolean;
  open: number;
  seats: Record<SeatKey, SeatView>;
  claim: { token: string; byName: string; expired: boolean } | null;
  shareText: string;
  holdTextVars: { when: string; venue: string };
}

export function MatchActions(p: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(p.claim?.expired ? t.matches.err.expired : null);
  const [login, setLogin] = useState<null | "join" | "claim">(null);
  const [loginStep, setLoginStep] = useState("details");
  const [me, setMe] = useState(p.me);
  const [preview, setPreview] = useState<Extract<PreviewResult, { ok: true }> | null>(null);
  const [holdUrl, setHoldUrl] = useState<string | null>(p.myHold ? `${p.matchUrl}?seat=${p.myHold.token}` : null);
  const [holdUntil, setHoldUntil] = useState<string | null>(p.myHold?.expiresAt ?? null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const err = (code: string) => setError((t.matches.err as Record<string, string>)[code] ?? t.matches.err.not_found);
  const labels = { open: t.matches.open, held: t.matches.held, right: t.sides.right, left: t.sides.left, even: t.matches.even };
  const timeOf = (iso: string) => new Intl.DateTimeFormat(intlLocale(t.locale), { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso));

  const findSeat = () => start(async () => {
    setError(null);
    const r = await previewJoin(p.matchId);
    if (!r.ok) return r.error === "login" ? setLogin("join") : err(r.error);
    setPreview(r);
  });
  const confirmJoin = () => start(async () => {
    const r = await joinAction(p.matchId);
    if (!r.ok) { setPreview(null); return err(r.error); }
    setPreview(null);
    router.refresh();
  });
  const claim = () => start(async () => {
    setError(null);
    const r = await claimAction(p.claim!.token);
    if (!r.ok) return r.error === "login" ? setLogin("claim") : err(r.error);
    router.replace(p.matchUrl.replace(/^https?:\/\/[^/]+/, ""));
    router.refresh();
  });
  const hold = () => start(async () => {
    const r = await holdAction(p.matchId);
    if (!r.ok) return err(r.error);
    setHoldUrl(`${p.matchUrl}?seat=${r.token}`);
    setHoldUntil(r.expiresAt);
    router.refresh();
  });
  const leave = () => start(async () => {
    const r = await leaveAction(p.matchId);
    if (!r.ok) return err(r.error);
    setConfirmLeave(false);
    setHoldUrl(null);
    router.refresh();
  });

  // the preview court: my seat filled in and lit
  const previewSeats = preview && me
    ? { ...p.seats, [preview.seat]: { kind: "player", name: t.matches.you, initials: me.name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase(), rating: me.rating, me: true } as SeatView }
    : p.seats;

  const errEl = error && <p role="alert" className="rounded-2xl bg-warn-bg px-3.5 py-3 text-sm font-semibold text-[#6b3d00]">{error}</p>;

  return (
    <div className="flex flex-col gap-3">
      {errEl}

      {p.claim && !p.claim.expired && !p.mySeat && (
        <section className="glass-blue rounded-[24px] p-5">
          <h2 className="text-xl font-bold">{fill(t.matches.claimTitle, { name: p.claim.byName })}</h2>
          <p className="mt-1 text-sm text-white/80">{t.matches.claimSub}</p>
          <button type="button" disabled={pending} onClick={claim} className="btn btn-neon mt-4 w-full"><Icon name="check" /> {t.matches.claim}</button>
        </section>
      )}

      {p.mySeat ? (
        <>
          <p className="flex items-center gap-2 rounded-2xl bg-ok-bg px-4 py-3 font-semibold text-[#0b5a30]"><Icon name="check" /> {t.matches.joined}</p>
          {(holdUrl || p.partnerSeatOpen) && (
            <section className="glass rounded-[24px] p-5">
              <h2 className="font-bold">{t.matches.holdTitle}</h2>
              <p className="mt-1 text-[13px] text-muted">{t.matches.holdSub}</p>
              {holdUrl ? (
                <>
                  <p className="mt-3 text-sm font-semibold text-blue">{fill(t.matches.holdUntil, { time: timeOf(holdUntil!) })}</p>
                  <a target="_blank" rel="noopener" className="btn btn-neon mt-2 w-full"
                    href={whatsappShareUrl(fill(t.matches.holdText, { name: me?.name ?? "", ...p.holdTextVars, url: holdUrl }))}>
                    <Icon name="wa" /> {t.matches.holdSend}
                  </a>
                </>
              ) : (
                <button type="button" disabled={pending} onClick={hold} className="btn btn-ink mt-3 w-full"><Icon name="users" /> {t.matches.hold}</button>
              )}
            </section>
          )}
          {confirmLeave ? (
            <div className="flex gap-2">
              <button type="button" disabled={pending} onClick={leave} className="btn btn-ink btn-sm flex-1">{t.matches.leave}</button>
              <button type="button" onClick={() => setConfirmLeave(false)} className="btn btn-ghost btn-sm flex-1">{t.my.cancel}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmLeave(true)} className="text-center text-sm text-muted underline">{t.matches.leave}</button>
          )}
        </>
      ) : p.open > 0 && !(p.claim && !p.claim.expired) && (
        <>
          <button type="button" disabled={pending || !!p.example} onClick={findSeat} className="btn btn-neon w-full">{pending ? "…" : t.matches.findSeat}</button>
          {p.example && <p className="text-center text-xs font-semibold text-muted">{t.example.match}</p>}
        </>
      )}

      <a href={whatsappShareUrl(p.shareText)} target="_blank" rel="noopener" className="btn btn-ghost w-full"><Icon name="wa" /> {t.matches.share}</a>

      {/* smart seat preview */}
      <Sheet open={!!preview} onClose={() => setPreview(null)} label={t.matches.seatTitle} stepKey={preview?.seat}>
        {preview && (
          <div>
            <h2 className="text-xl font-bold">{t.matches.seatTitle}</h2>
            <p className="mt-1 text-sm text-muted">{t.matches.seatSub}</p>
            <div className="mt-4"><Court seats={previewSeats} pA={preview.pA} labels={labels} highlight={preview.seat} /></div>
            <p className="mt-4 text-lg font-bold">
              {fill(t.matches.youPlay, { side: t.sides[seatSide(preview.seat)] })}{" "}
              {preview.partner ? fill(t.matches.withPartner, { name: preview.partner }) : t.matches.withOpen}
              {preview.opponents.length > 0 && <>, {fill(t.matches.against, { names: preview.opponents.join(" & ") })}</>}
            </p>
            {preview.clash && <p className="mt-2 rounded-2xl bg-warn-bg px-3.5 py-3 text-sm text-[#6b3d00]">{fill(t.matches.clash, { side: t.sides[seatSide(preview.seat)] })}</p>}
            <button type="button" data-autofocus disabled={pending} onClick={confirmJoin} className="btn btn-neon mt-4 w-full"><Icon name="check" /> {t.matches.confirmJoin}</button>
          </div>
        )}
      </Sheet>

      {/* log in, then carry on with what they tapped */}
      <Sheet open={!!login} onClose={() => setLogin(null)} label={t.auth.login} stepKey={loginStep}>
        <AuthFlow onStep={setLoginStep} onDone={m => {
          setMe(m);
          const next = login;
          setLogin(null);
          router.refresh();
          if (next === "claim") claim(); else findSeat();
        }} />
      </Sheet>
    </div>
  );
}
