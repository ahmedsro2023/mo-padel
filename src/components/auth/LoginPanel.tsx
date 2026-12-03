"use client";

import { useRouter } from "next/navigation";
import { useTransition, useState, type FormEvent } from "react";
import { changePassword, orgLogin } from "@/app/actions/org";
import { useT } from "@/i18n/client";
import { AuthFlow } from "./AuthFlow";
import { Field, Primary } from "./LoginFlow";

/** Player pages: sign up or log in, then go to `next`. */
export function PlayerAuthPanel({ next, start }: { next: string; start: "signup" | "login" }) {
  const router = useRouter();
  return <AuthFlow start={start} onDone={() => { router.push(next); router.refresh(); }} />;
}

/** Organizer login: email + password. */
export function OrgLoginForm() {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await orgLogin(email, password);
      if (!r.ok) return setError(t.orgAuth.wrong);
      router.push("/org");
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-xl font-bold">{t.orgAuth.title}</h2>
      <p className="mt-1 text-sm text-muted">{t.orgAuth.sub}</p>
      <label htmlFor="oe" className="mt-4 block text-sm font-semibold">{t.orgAuth.email}</label>
      <Field ltr>
        <input id="oe" type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      </Field>
      <label htmlFor="op" className="mt-3 block text-sm font-semibold">{t.orgAuth.password}</label>
      <Field ltr>
        <input id="op" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      </Field>
      {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <Primary pending={pending} disabled={!email || !password}>{t.orgAuth.login}</Primary>
    </form>
  );
}

export function ChangePasswordForm() {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const r = await changePassword(current, next);
        if (r.ok) { setMsg({ ok: true, text: t.orgAuth.changed }); setCurrent(""); setNext(""); return; }
        setMsg({ ok: false, text: r.error === "short" ? t.orgAuth.short : r.error === "same" ? t.orgAuth.same : t.orgAuth.wrong });
      });
    }}>
      <h2 className="font-bold">{t.orgAuth.changeTitle}</h2>
      <label htmlFor="cp1" className="mt-3 block text-sm font-semibold">{t.orgAuth.current}</label>
      <Field ltr>
        <input id="cp1" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" />
      </Field>
      <label htmlFor="cp2" className="mt-3 block text-sm font-semibold">{t.orgAuth.next}</label>
      <Field ltr>
        <input id="cp2" type="password" autoComplete="new-password" minLength={8} value={next} onChange={e => setNext(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" />
      </Field>
      {msg && <p role="status" className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>{msg.text}</p>}
      <Primary pending={pending} disabled={!current || !next}>{t.orgAuth.change}</Primary>
    </form>
  );
}
