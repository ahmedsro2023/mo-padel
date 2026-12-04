"use client";

import { useRouter } from "next/navigation";
import { useTransition, useState } from "react";
import { changePasswordAction } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { AuthFlow } from "./AuthFlow";
import { Field, Primary } from "./LoginFlow";

/** Sign up or log in, then go to `next`; organizers land on their dashboard unless a page asked for them. */
export function PlayerAuthPanel({ next, start }: { next: string | null; start: "signup" | "login" }) {
  const router = useRouter();
  return <AuthFlow start={start} onDone={(_, organizer) => { router.push(next ?? (organizer ? "/org" : "/me")); router.refresh(); }} />;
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
        const r = await changePasswordAction(current, next);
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
