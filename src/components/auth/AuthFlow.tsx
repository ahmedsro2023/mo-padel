"use client";

import { useState } from "react";
import type { ProfileDraft } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { LoginFlow } from "./LoginFlow";
import { SignupFlow } from "./SignupFlow";

/** Sign-up first (details, then number and code), with a switch to plain log-in for returning players. */
export function AuthFlow({ onDone, onStep, start = "signup" }: {
  onDone: (me: ProfileDraft) => void;
  onStep?: (s: string) => void;
  start?: "signup" | "login";
}) {
  const t = useT();
  const [mode, setMode] = useState(start);
  if (mode === "login") return (
    <div>
      <LoginFlow onDone={onDone} onStep={onStep} />
      <p className="mt-4 text-center text-sm text-muted">
        {t.signup.newHere} <button type="button" onClick={() => setMode("signup")} className="font-semibold text-blue underline">{t.signup.signUp}</button>
      </p>
    </div>
  );
  return <SignupFlow onDone={me => onDone(me)} onStep={onStep} onLogin={() => setMode("login")} />;
}
