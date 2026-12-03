"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptInviteAction } from "@/app/actions/apply";
import type { Dict } from "@/i18n";
import { useT } from "@/i18n/client";
import { AuthFlow } from "./auth/AuthFlow";
import { Sheet } from "./Sheet";
import { Icon } from "./ui";
import { RulesAgree } from "./RulesAgree";

type Blocked = keyof Dict["invite"]["err"] | null;

export function InviteAccept({ token, slug, loggedIn, blocked, rules = null }: {
  token: string; slug: string; loggedIn: boolean; blocked: Blocked; rules?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(blocked ? t.invite.err[blocked] : null);
  const [login, setLogin] = useState(false);
  const [step, setStep] = useState("details");
  const [agreed, setAgreed] = useState(false);

  const accept = () => start(async () => {
    const r = await acceptInviteAction(token, agreed);
    if (!r.ok) return setError(t.invite.err[r.error]);
    router.push(`/t/${r.slug}`);
    router.refresh();
  });

  if (blocked) return (
    <div>
      <p role="alert" className="rounded-2xl bg-warn-bg px-3.5 py-3 text-sm font-semibold text-[#6b3d00]">{error}</p>
      <a href={`/t/${slug}`} className="btn btn-ink mt-3 w-full">{t.org.openPublic}</a>
    </div>
  );

  return (
    <>
      {rules && <div className="mb-3"><RulesAgree rules={rules} checked={agreed} onChange={v => { setAgreed(v); setError(null); }} /></div>}
      {error && <p role="alert" className="text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <button type="button" disabled={pending || (!!rules && !agreed)} onClick={() => (loggedIn ? accept() : setLogin(true))} className="btn btn-neon w-full">
        <Icon name="check" /> {loggedIn ? t.invite.confirm : t.invite.confirmLogin}
      </button>
      <Sheet open={login} onClose={() => setLogin(false)} label={t.auth.login} stepKey={step}>
        <AuthFlow onStep={setStep} onDone={() => { setLogin(false); accept(); }} />
      </Sheet>
    </>
  );
}
