"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { requestCode, saveProfile, verifyCode, type ProfileDraft } from "@/app/actions/auth";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import { LevelPicker, SidePicker } from "../pickers";
import { Ltr } from "../ui";
import { displayPhone, PHONE_FLAG, PHONE_PLACEHOLDER } from "@/lib/region";

export type LoginStep = "phone" | "code" | "profile";
const DEFAULT_PROFILE: ProfileDraft = { name: "", rating: 3.0, side: "right" };

/** Phone → WhatsApp code → (first time only) name, level, side. */
export function LoginFlow({ onDone, onStep, title, sub, saveLabel }: {
  onDone: (me: ProfileDraft) => void;
  onStep?: (s: LoginStep) => void;
  title?: string;
  sub?: string;
  saveLabel?: string;
}) {
  const t = useT();
  const [step, setStepState] = useState<LoginStep>("phone");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [code, setCode] = useState("");
  const [shadow, setShadow] = useState(false);
  const [profile, setProfile] = useState<ProfileDraft>(DEFAULT_PROFILE);

  const setStep = (s: LoginStep) => { setError(null); setStepState(s); onStep?.(s); };
  const run = (fn: () => Promise<void>) => start(() => { void fn(); });

  const send = (raw: string, next: boolean) => run(async () => {
    const r = await requestCode(raw);
    if (!r.ok) return setError(fill(t.auth.err[r.error], { sec: r.retryInSec ?? 30 }));
    setPhone(r.phone);
    setDevCode(r.devCode);
    setCode("");
    if (next) setStep("code");
    else setError(null);
  });

  const check = (value: string) => run(async () => {
    const r = await verifyCode(phone, value);
    if (!r.ok) return setError(fill(t.auth.err[r.error], { n: r.attemptsLeft ?? 0 }));
    if (r.done) return onDone(r.me);
    setShadow(!!r.prefill);
    setProfile(r.prefill ?? DEFAULT_PROFILE);
    setStep("profile");
  });

  const onProfile = (e: FormEvent) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) return setError(t.auth.err.name);
    run(async () => {
      const r = await saveProfile({ ...profile, name: profile.name.trim() });
      if (!r.ok) return setError(r.field === "name" ? t.auth.err.name : t.auth.err[r.error]);
      onDone(r.me);
    });
  };

  const err = error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>;

  if (step === "phone") return (
    <form onSubmit={e => { e.preventDefault(); send(phoneInput, true); }} noValidate>
      <h2 className="text-xl font-bold">{title ?? t.auth.phoneTitle}</h2>
      <p className="mt-1 text-sm text-muted">{sub ?? t.auth.phoneSub}</p>
      <label htmlFor="ph" className="sr-only">{t.auth.phoneLabel}</label>
      <Field ltr prefix={PHONE_FLAG}>
        <input id="ph" data-autofocus type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={PHONE_PLACEHOLDER}
          maxLength={14} value={phoneInput} onChange={e => setPhoneInput(e.target.value.replace(/[^\d+٠-٩ ]/g, ""))}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      </Field>
      {err}
      <Primary pending={pending}>{t.auth.sendCode}</Primary>
    </form>
  );

  if (step === "code") return (
    <form onSubmit={e => { e.preventDefault(); check(code); }} noValidate>
      <h2 className="text-xl font-bold">{t.auth.codeTitle}</h2>
      <p className="mt-1 text-sm text-muted">
        {fill(t.auth.codeSub, { phone: "" })}<Ltr>{displayPhone(phone)}</Ltr>{" "}
        <button type="button" onClick={() => setStep("phone")} className="underline">{t.auth.changePhone}</button>
      </p>
      <label htmlFor="otp" className="sr-only">{t.auth.codeLabel}</label>
      <Field>
        <input id="otp" data-autofocus inputMode="numeric" autoComplete="one-time-code" maxLength={4} placeholder="····" dir="ltr"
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
    <form onSubmit={onProfile} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold">{t.auth.profileTitle}</h2>
        <p className="mt-1 text-sm text-muted">{shadow ? t.auth.shadowSub : t.auth.profileSub}</p>
      </div>
      <div>
        <label htmlFor="pn" className="mb-1.5 block text-sm font-semibold">{t.auth.name}</label>
        <Field>
          <input id="pn" data-autofocus autoComplete="name" placeholder={t.auth.namePh} maxLength={40} value={profile.name}
            onChange={e => setProfile({ ...profile, name: e.target.value })}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
      </div>
      <div>
        <label htmlFor="lv" className="mb-1.5 block text-sm font-semibold">{t.auth.level}</label>
        <LevelPicker id="lv" value={profile.rating} onChange={rating => setProfile({ ...profile, rating })} />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t.auth.side}</p>
        <SidePicker label={t.auth.side} value={profile.side} onChange={side => setProfile({ ...profile, side })} />
      </div>
      {err}
      <Primary pending={pending}>{saveLabel ?? t.auth.continue}</Primary>
    </form>
  );
}

export function Primary({ children, pending, disabled, onClick, type = "submit" }: {
  children: ReactNode; pending?: boolean; disabled?: boolean; onClick?: () => void; type?: "submit" | "button";
}) {
  return (
    <button type={type} onClick={onClick} disabled={pending || disabled} className="btn btn-neon mt-4 w-full disabled:opacity-50">
      {pending ? "…" : children}
    </button>
  );
}

export function Field({ children, ltr, prefix }: { children: ReactNode; ltr?: boolean; prefix?: string }) {
  return (
    <div dir={ltr ? "ltr" : undefined}
      className="mt-3 flex min-h-14 items-center gap-2 rounded-[18px] border-[1.5px] border-ink/10 bg-white px-3.5 focus-within:border-blue focus-within:shadow-[0_0_0_4px_rgb(22_56_232/0.12)]">
      {prefix && <span className="font-semibold text-muted" aria-hidden="true">{prefix}</span>}
      {children}
    </div>
  );
}
