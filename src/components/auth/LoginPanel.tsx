"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { becomeOrganizer } from "@/app/actions/org";
import { useT } from "@/i18n/client";
import { Field, LoginFlow, Primary } from "./LoginFlow";

/**
 * Full-page login.
 * Organizer: after the code, the server page decides — known organizer → dashboard,
 * anyone else → `needsClub` comes back true and we ask for the club name.
 */
export function LoginPanel({ role, next, needsClub: needsClubProp }: { role: "player" | "organizer"; next: string; needsClub?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [needsClub, setNeedsClub] = useState(!!needsClubProp);
  const [club, setClub] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => setNeedsClub(!!needsClubProp), [needsClubProp]);

  if (needsClub) return (
    <form noValidate onSubmit={e => {
      e.preventDefault();
      if (club.trim().length < 2) return setError(t.org.clubErr);
      start(async () => {
        const r = await becomeOrganizer(club);
        if (!r.ok) return setError(t.org.clubErr);
        router.push(next);
        router.refresh();
      });
    }}>
      <h2 className="text-xl font-bold">{t.org.clubTitle}</h2>
      <p className="mt-1 text-sm text-muted">{t.org.clubSub}</p>
      <label htmlFor="club" className="sr-only">{t.org.clubTitle}</label>
      <Field>
        <input id="club" autoFocus maxLength={60} placeholder={t.org.clubPh} value={club} onChange={e => setClub(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" />
      </Field>
      {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>}
      <Primary pending={pending}>{t.org.clubSave}</Primary>
    </form>
  );

  return (
    <LoginFlow
      title={role === "organizer" ? t.org.loginTitle : undefined}
      sub={role === "organizer" ? t.org.loginSub : undefined}
      onDone={() => {
        if (role === "organizer") router.refresh();
        else { router.push(next); router.refresh(); }
      }} />
  );
}
