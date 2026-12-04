"use client";

import { useState, useTransition, type FormEvent } from "react";
import { signUpAction, type ProfileDraft } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { PHONE_FLAG, PHONE_PLACEHOLDER } from "@/lib/region";
import { LevelPicker, SidePicker } from "../pickers";
import { Field, PasswordInput, Primary } from "./LoginFlow";

/** New player, one page: name → side → level → mobile number → email (optional) → password. */
export function SignupFlow({ onDone, onLogin }: { onDone: (me: ProfileDraft) => void; onLogin?: () => void }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileDraft>({ name: "", rating: 3.0, side: "right" });
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (profile.name.trim().length < 2) return setError(t.acct.err.name);
    if (password.length < 8) return setError(t.acct.err.password_short);
    start(async () => {
      const r = await signUpAction({ ...profile, name: profile.name.trim(), phone, email, password });
      if (!r.ok) return setError(t.acct.err[r.error]);
      onDone(r.me);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold">{t.signup.title}</h2>
        <p className="mt-1 text-sm text-muted">{t.acct.signupSub}</p>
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
            maxLength={16} value={phone} onChange={e => setPhone(e.target.value.replace(/[^\d+٠-٩ ]/g, ""))}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
        <p className="mt-1.5 text-[13px] text-muted">{t.signup.phoneSub}</p>
      </div>
      <div>
        <label htmlFor="sem" className="block text-sm font-semibold">{t.acct.email}</label>
        <Field ltr>
          <input id="sem" type="email" autoComplete="email" placeholder={t.acct.emailPh} maxLength={120} value={email}
            onChange={e => setEmail(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
        </Field>
      </div>
      <div>
        <label htmlFor="spw" className="block text-sm font-semibold">{t.acct.passwordNew}</label>
        <PasswordInput id="spw" value={password} onChange={setPassword} autoComplete="new-password" />
      </div>
      {error && <p role="alert" className="text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <Primary pending={pending}>{t.acct.createBtn}</Primary>
      {onLogin && (
        <p className="text-center text-sm text-muted">
          {t.signup.haveAccount} <button type="button" onClick={onLogin} className="font-semibold text-blue underline">{t.signup.logIn}</button>
        </p>
      )}
    </form>
  );
}
