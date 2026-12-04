"use client";

import { useRouter } from "next/navigation";
import { rulesFor } from "@/content/padel-rules";
import { useState, useTransition, type ReactNode } from "react";
import { lookupPartner, previewApply, submitApply, type ApplyDraft } from "@/app/actions/apply";
import type { ProfileDraft } from "@/app/actions/auth";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import type { Warning } from "@/lib/apply/rules";
import { whatsappShareUrl } from "@/lib/links/share";
import { AuthFlow } from "./auth/AuthFlow";
import { Field, Primary } from "./auth/LoginFlow";
import { LevelPicker, SidePicker } from "./pickers";
import { Sheet, Steps } from "./Sheet";
import { Icon, Ltr } from "./ui";
import { RulesAgree } from "./RulesAgree";
import { fillTemplate } from "@/lib/links/templates";
import { PHONE_FLAG, PHONE_PLACEHOLDER } from "@/lib/region";

export interface SheetTournament {
  id: string; name: string; levelMin: number; levelMax: number; teamCap: number | null;
  playType: "social" | "competition";
  /** social: alone, as a pair, or either */
  socialEntry?: "solo" | "pairs" | "both";
  /** competition rules the player must agree to (null = none) */
  rules: string | null;
  /** the organizer's own partner-invite message (null = default) */
  inviteTemplate?: string | null;
}
type Step = "auth" | "mode" | "review" | "done";
type Mode = ApplyDraft["mode"];
const r1 = (n: number) => n.toFixed(1);

/** Bottom sheet: (login if needed) → how you play → review warnings → done + partner invite link. */
export function ApplySheet({ open, onClose, me: initialMe, tournament, channelKey }: {
  open: boolean;
  onClose: () => void;
  me: ProfileDraft | null;
  tournament: SheetTournament;
  channelKey?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const [me, setMe] = useState<ProfileDraft | null>(initialMe);
  // social: no choices to make (everyone comes alone), straight to confirm
  const isSocial = tournament.playType === "social";
  const entry = tournament.socialEntry ?? "solo";
  // `social` = the quick path: social and everyone signs up alone
  const social = isSocial && entry === "solo";
  const afterAuth: Step = social ? "review" : "mode";
  const [step, setStep] = useState<Step>(initialMe ? afterAuth : "auth");
  const [agreed, setAgreed] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<Mode | null>(social ? "solo" : null);
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerFound, setPartnerFound] = useState<ProfileDraft | null>(null);
  const [partnerLooked, setPartnerLooked] = useState(false);
  const [partner, setPartner] = useState<ProfileDraft>({ name: "", rating: 3.0, side: "left" });
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const go = (s: Step) => { setError(null); setStep(s); };
  const run = (fn: () => Promise<void>) => start(() => { void fn(); });

  const draft = (): ApplyDraft => ({
    tournamentId: tournament.id,
    mode: mode!,
    channelKey,
    agreedRules: agreed,
    ...(mode === "phone" ? { partnerPhone, partner: partnerFound ? undefined : { ...partner, name: partner.name.trim() } } : {}),
  });

  const lookup = (value: string) => {
    setPartnerPhone(value);
    setPartnerFound(null);
    setPartnerLooked(false);
    if (value.replace(/\D/g, "").length < 11) return;
    run(async () => {
      const r = await lookupPartner(value);
      if (!r.ok) return setError(t.apply.err[r.error]);
      setError(null);
      setPartnerLooked(true);
      setPartnerFound(r.found ? { name: r.name, rating: r.rating, side: r.side } : null);
    });
  };

  const toReview = () => {
    if (mode === "phone") {
      if (!partnerLooked) return setError(t.apply.err.phone_invalid);
      if (!partnerFound && partner.name.trim().length < 2) return setError(t.apply.err.partner_profile_required);
    }
    run(async () => {
      setWarnings(await previewApply(draft()));
      go("review");
    });
  };

  const submit = () => run(async () => {
    if (tournament.rules && !agreed) return setError(t.apply.err.rules_not_agreed);
    const r = await submitApply(draft());
    if (!r.ok) return setError(t.apply.err[r.error]);
    setInviteUrl(r.inviteUrl);
    go("done");
    router.refresh();
  });

  const flow: Step[] = [...(initialMe ? [] : ["auth" as const]), ...(social ? [] : ["mode" as const]), "review"];
  const idx = flow.indexOf(step);
  const err = error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>;

  let body: ReactNode = null;
  if (step === "auth") body = (
    <AuthFlow onDone={m => { setMe(m); router.refresh(); go(afterAuth); }} />
  );

  if (step === "mode") body = (
    <div>
      <h2 className="text-xl font-bold">{t.apply.modeTitle}</h2>
      <p className="mt-1 text-sm text-muted">{tournament.name}</p>
      <div className="mt-4 flex flex-col gap-2.5" role="radiogroup" aria-label={t.apply.modeTitle}>
        {([
          ["invite", t.apply.modeInvite, t.apply.modeInviteSub],
          ["phone", t.apply.modePhone, t.apply.modePhoneSub],
          ["solo", isSocial ? t.ev.solo : t.apply.modeSolo, isSocial ? t.play.mixedSub : t.apply.modeSoloSub],
        ] as const).filter(([k]) => !(isSocial && entry === "pairs" && k === "solo")).map(([k, title, sub], i) => (
          <button key={k} type="button" role="radio" aria-checked={mode === k} data-autofocus={i === 0 ? true : undefined}
            onClick={() => { setMode(k); setError(null); }}
            className={`w-full rounded-[22px] border-[1.5px] bg-white p-4 text-start ${
              mode === k ? "border-blue shadow-[0_0_0_4px_rgb(22_56_232/0.1)]" : "border-ink/10"}`}>
            <b className="block">{title}</b>
            <span className="text-[13px] text-muted">{sub}</span>
          </button>
        ))}
      </div>

      {mode === "phone" && (
        <div className="mt-4 flex flex-col gap-3">
          <div>
            <label htmlFor="pp" className="block text-sm font-semibold">{t.apply.partnerPhone}</label>
            <Field ltr prefix={PHONE_FLAG}>
              <input id="pp" type="tel" inputMode="numeric" placeholder={PHONE_PLACEHOLDER} maxLength={14} value={partnerPhone}
                onChange={e => lookup(e.target.value.replace(/[^\d+٠-٩]/g, ""))}
                className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
            </Field>
          </div>
          {partnerFound && (
            <p className="flex items-center gap-2 rounded-2xl bg-ok-bg px-3.5 py-3 text-sm text-[#0b5a30]">
              <Icon name="check" /> {fill(t.apply.partnerFound, { name: partnerFound.name })} · {t.sides[partnerFound.side]} · <Ltr>{r1(partnerFound.rating)}</Ltr>
            </p>
          )}
          {partnerLooked && !partnerFound && (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] text-muted">{t.apply.partnerNew}</p>
              <div>
                <label htmlFor="pnm" className="block text-sm font-semibold">{t.apply.partnerName}</label>
                <Field>
                  <input id="pnm" maxLength={40} value={partner.name} onChange={e => setPartner({ ...partner, name: e.target.value })}
                    className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
                </Field>
              </div>
              <div>
                <label htmlFor="plv" className="mb-1.5 block text-sm font-semibold">{t.apply.partnerLevel} <Ltr>{r1(partner.rating)}</Ltr></label>
                <LevelPicker id="plv" compact value={partner.rating} onChange={rating => setPartner({ ...partner, rating })} />
              </div>
              <SidePicker label={t.apply.partnerSide} value={partner.side} onChange={side => setPartner({ ...partner, side })} />
            </div>
          )}
        </div>
      )}
      {err}
      <Primary type="button" pending={pending} disabled={!mode} onClick={toReview}>{t.auth.continue}</Primary>
    </div>
  );

  if (step === "review" && me) {
    const p = partnerFound ?? partner;
    const partnerLabel = social || (isSocial && mode === "solo") ? t.play.mixed : mode === "solo" ? t.apply.partnerSolo : mode === "invite" ? t.apply.partnerByLink : `${p.name} · ${r1(p.rating)}`;
    const range = `${r1(tournament.levelMin)}–${r1(tournament.levelMax)}`;
    body = (
      <div>
        <h2 className="text-xl font-bold">{t.apply.reviewTitle}</h2>
        <dl className="mt-3.5 rounded-[22px] border border-ink/10 bg-white px-4 py-1">
          {[[t.apply.tournament, tournament.name], [t.apply.you, `${me.name} · ${t.sides[me.side]} · ${r1(me.rating)}`], [t.apply.partner, partnerLabel]]
            .map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-ink/10 py-3 last:border-0">
                <dt className="text-muted">{k}</dt><dd className="text-end font-bold">{v}</dd>
              </div>
            ))}
        </dl>
        <div className="mt-3 flex flex-col gap-2">
          {isSocial ? (
            <p className="flex items-center gap-2 rounded-2xl bg-ok-bg px-3.5 py-3 text-sm text-[#0b5a30]"><Icon name="users" />{mode === "solo" ? t.play.socialNote : t.play.inSub}</p>
          ) : warnings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-2xl bg-ok-bg px-3.5 py-3 text-sm text-[#0b5a30]"><Icon name="check" />{t.apply.allGood}</p>
          ) : warnings.map(w => (
            <p key={w} className="rounded-2xl bg-warn-bg px-3.5 py-3 text-sm text-[#6b3d00]">
              {fill(t.apply.warn[w], { r: r1(me.rating), range, cap: tournament.teamCap ? r1(tournament.teamCap) : "" })}
            </p>
          ))}
        </div>
        {tournament.rules && <RulesAgree rules={rulesFor(tournament.rules, t.locale) ?? tournament.rules} checked={agreed} onChange={v => { setAgreed(v); setError(null); }} />}
        {err}
        <Primary type="button" pending={pending} disabled={!!tournament.rules && !agreed} onClick={submit}>{t.apply.submit}</Primary>
        {!social && <button type="button" onClick={() => go("mode")} className="btn btn-ghost btn-sm mt-2 w-full">{t.apply.back}</button>}
      </div>
    );
  }

  if (step === "done" && me) {
    const text = inviteUrl ? fillTemplate(tournament.inviteTemplate || t.apply.inviteText, { name: me.name, event: tournament.name, link: inviteUrl }) : "";
    body = (
      <div>
        <div className="text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-ok-bg text-ok"><Icon name="check" className="size-7" /></div>
          <h2 className="mt-3 text-xl font-bold">{fill(isSocial ? t.play.doneTitle : t.apply.doneTitle, { name: tournament.name })}</h2>
          <p className="mt-1 text-sm text-muted">{isSocial ? t.play.inSub : t.apply.doneSub}</p>
        </div>
        {inviteUrl && (
          <div className="mt-4 rounded-[22px] border border-ink/10 bg-white p-3.5">
            <b>{t.apply.inviteLabel}</b>
            <p className="mt-2 truncate rounded-full bg-canvas px-4 py-2.5 text-start text-sm font-semibold text-deep" dir="ltr">
              {inviteUrl.replace("https://", "")}
            </p>
            <a href={whatsappShareUrl(text)} target="_blank" rel="noopener" data-autofocus className="btn btn-neon mt-2.5 w-full">
              <Icon name="wa" /> {t.apply.sendInvite}
            </a>
          </div>
        )}
        <button type="button" onClick={onClose} className="btn btn-ink mt-3 w-full" data-autofocus={inviteUrl ? undefined : true}>{t.apply.ok}</button>
      </div>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} label={t.apply.cta} stepKey={step}>
      {step !== "done" && idx >= 0 && <Steps total={flow.length} current={idx} />}
      {body}
    </Sheet>
  );
}
