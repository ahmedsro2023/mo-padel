"use client";

import { useState, useTransition, type FormEvent } from "react";
import { requestCode, saveProfile, verifyCode, type ProfileDraft } from "@/app/actions/auth";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { displayPhone, PHONE_FLAG, PHONE_PLACEHOLDER } from "@/lib/region";
import { LevelPicker, SidePicker } from "../pickers";
import { Ltr } from "../ui";
import { Field, Primary } from "./LoginFlow";

export type SignupStep = "details" | "code";

/**
 * New player, one page: name → side → level → mobile number, then the code.
 * If the number already has an account, the code logs them into it.
 */
export function SignupFlow({ onDone, onStep, onLogin }: {
  onDone: (me: ProfileDraft, existing: boolean) => void;
  onStep?: (s: SignupStep) => void;
  onLogin?: () => void;
}) {
  const t = useT();
  const [step, setStepState] = useState<SignupStep>("details");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileDraft>({ name: "", rating: 3.0, side: "right" });
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [code, setCode] = useState("");

  const setStep = (s: SignupStep) => { setError(null); setStepState(s); onStep?.(s); };
  const run = (fn: () => Promise<void>) => start(() => { void fn(); });

  const send = (raw: string, next: boolean) => run(async () => {
    const r = await requestCode(raw);
    if (!r.ok) return setError(fill(t.auth.err[r.error], { sec: r.retryInSec ?? 30 }));
    setPhone(r.phone);
    setDevCode(r.devCode);
    setCode("");
    if (next) setStep("code");
  });

  const onDetails = (e: FormEvent) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) return setError(t.auth.err.name);
    send(phoneInput, true);
  };

  const check = (value: string) => run(async () => {
    const r = await verifyCode(phone, value);
    if (!r.ok) return setError(fill(t.auth.err[r.error], { n: r.attemptsLeft ?? 0 }));
    if (r.done) return onDone(r.me, true);
    const saved = await saveProfile({ ...profile, name: profile.name.trim() });
    if (!saved.ok) return setError(t.auth.err[saved.error === "invalid" ? "invalid" : "not_verified"]);
    onDone(saved.me, false);
  });

  const err = error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>;
  const switchLink = onLogin && (
    <p className="mt-4 text-center text-sm text-muted">
      {t.signup.haveAccount} <button type="button" onClick={onLogin} className="font-semibold text-blue underline">{t.signup.logIn}</button>
    </p>
  );

  if (step === "code") return (
    <form onSubmit={e => { e.preventDefault(); check(code); }} noValidate>
      <h2 className="text-xl font-bold">{t.auth.codeTitle}</h2>
      <p className="mt-1 text-sm text-muted">
        {fill(t.auth.codeSub, { phone: "" })}<Ltr>{displayPhone(phone)}</Ltr>{" "}
        <button type="button" onClick={() => setStep("details")} className="underline">{t.auth.changePhone}</button>
      </p>
      <label htmlFor="sotp" className="sr-only">{t.auth.codeLabel}</label>
      <Field>
        <input id="sotp" data-autofocus inputMode="numeric" autoComplete="one-time-code" maxLength={4} placeholder="····" dir="ltr"
          value={code}
          onChange={e => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 4);
            setCode(v);
            if (v.length === 4) check(v);
          }}
          className="min-w-0 flex-1 bg-transparent py-3 text-center font-display text-3xl tracking-[.6em] outline-none" />
      </Field>
      {devCode && <p className="mt-2 text-center text-[13px] text-muted">{fill(t.auth.devCode, { code: devCode })}</p>}
      {err}
      <Primary pending={pending} disabled={code.length !== 4}>{t.auth.continue}</Primary>
      <button type="button" onClick={() => send(phone, false)} disabled={pending} className="mt-3 w-full text-center text-sm text-muted underline">
        {t.auth.resend}
      </button>
    </form>
  );

  return (
    <form onSubmit={onDetails} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold">{t.signup.title}</h2>
        <p className="mt-1 text-sm text-muted">{t.signup.sub}</p>
      </div>
      <div>
        <label htmlFor="sn" className="block text-sm font-semibold">{t.auth.name}</label>
        <Field>
          <input id="sn" data-autofocus autoComplete="name" placeholder={t.auth.namePh} maxLength={40} value={profile.name}
            onChange={e => setProfile({ ...profile, name: e.target.value })}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t.auth.side}</p>
        <SidePicker label={t.auth.side} value={profile.side} onChange={side => setProfile({ ...profile, side })} />
      </div>
      <div>
        <label htmlFor="slv" className="mb-1.5 block text-sm font-semibold">{t.auth.level}</label>
        <LevelPicker id="slv" value={profile.rating} onChange={rating => setProfile({ ...profile, rating })} />
      </div>
      <div>
        <label htmlFor="sph" className="block text-sm font-semibold">{t.signup.phoneTitle}</label>
        <Field ltr prefix={PHONE_FLAG}>
          <input id="sph" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={PHONE_PLACEHOLDER}
            maxLength={16} value={phoneInput} onChange={e => setPhoneInput(e.target.value.replace(/[^\d+٠-٩ ]/g, ""))}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
        <p className="mt-1.5 text-[13px] text-muted">{t.signup.phoneSub}</p>
      </div>
      {err}
      <Primary pending={pending}>{t.signup.create}</Primary>
      {switchLink}
    </form>
  );
}
