"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { logInAction, type ProfileDraft } from "@/app/actions/auth";
import { useT } from "@/i18n/client";

/** Mobile number (or email) + password. Organizers use the same form. */
export function LoginFlow({ onDone }: { onDone: (me: ProfileDraft, organizer: boolean) => void }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await logInAction(id, password);
      if (!r.ok) return setError(t.acct.err[r.error]);
      onDone(r.me, r.organizer);
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-xl font-bold">{t.acct.loginTitle}</h2>
      <p className="mt-1 text-sm text-muted">{t.acct.loginSub}</p>
      <label htmlFor="li" className="mt-4 block text-sm font-semibold">{t.acct.identifier}</label>
      <Field ltr>
        <input id="li" data-autofocus autoComplete="username" inputMode="email" placeholder={t.acct.identifierPh} value={id}
          onChange={e => setId(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      </Field>
      <label htmlFor="lp" className="mt-3 block text-sm font-semibold">{t.acct.password}</label>
      <PasswordInput id="lp" value={password} onChange={setPassword} autoComplete="current-password" />
      {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <Primary pending={pending} disabled={!id.trim() || !password}>{t.acct.loginBtn}</Primary>
      <p className="mt-3 text-center text-[13px] text-muted">{t.acct.forgot}</p>
    </form>
  );
}

/** Password field with a show/hide toggle (phones make typing passwords error-prone). */
export function PasswordInput({ id, value, onChange, autoComplete }: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: "current-password" | "new-password";
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  return (
    <Field ltr>
      <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={e => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      <button type="button" onClick={() => setShow(!show)} className="text-sm font-semibold text-blue">{show ? t.acct.hide : t.acct.show}</button>
    </Field>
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
