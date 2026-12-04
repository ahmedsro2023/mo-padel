"use client";

import { useState } from "react";
import type { ProfileDraft } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { LoginFlow } from "./LoginFlow";
import { SignupFlow } from "./SignupFlow";

/** Sign-up first (one page), with a switch to log-in for returning players and organizers. */
export function AuthFlow({ onDone, start = "signup" }: {
  onDone: (me: ProfileDraft, organizer: boolean) => void;
  /** kept for callers that track the sheet's step; both forms are single steps now */
  onStep?: (s: string) => void;
  start?: "signup" | "login";
}) {
  const t = useT();
  const [mode, setMode] = useState(start);
  if (mode === "login") return (
    <div>
      <LoginFlow onDone={onDone} />
      <p className="mt-4 text-center text-sm text-muted">
        {t.signup.newHere} <button type="button" onClick={() => setMode("signup")} className="font-semibold text-blue underline">{t.signup.signUp}</button>
      </p>
    </div>
  );
  return <SignupFlow onDone={me => onDone(me, false)} onLogin={() => setMode("login")} />;
}
