"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptInviteAction } from "@/app/actions/apply";
import type { Dict } from "@/i18n";
import { useT } from "@/i18n/client";
import { LoginFlow, type LoginStep } from "./auth/LoginFlow";
import { Sheet, Steps } from "./Sheet";
import { Icon } from "./ui";

type Blocked = keyof Dict["invite"]["err"] | null;

export function InviteAccept({ token, slug, loggedIn, blocked }: { token: string; slug: string; loggedIn: boolean; blocked: Blocked }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(blocked ? t.invite.err[blocked] : null);
  const [login, setLogin] = useState(false);
  const [step, setStep] = useState<LoginStep>("phone");

  const accept = () => start(async () => {
    const r = await acceptInviteAction(token);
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
      {error && <p role="alert" className="text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <button type="button" disabled={pending} onClick={() => (loggedIn ? accept() : setLogin(true))} className="btn btn-neon w-full">
        <Icon name="check" /> {loggedIn ? t.invite.confirm : t.invite.confirmLogin}
      </button>
      <Sheet open={login} onClose={() => setLogin(false)} label={t.auth.login} stepKey={step}>
        <Steps total={3} current={["phone", "code", "profile"].indexOf(step)} />
        <LoginFlow onStep={setStep} onDone={() => { setLogin(false); accept(); }} />
      </Sheet>
    </>
  );
}
