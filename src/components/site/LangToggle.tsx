"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";
import { useT } from "@/i18n/client";

/** Shows the other language in its own script: "عربي" on English pages, "English" on Arabic ones. */
export function LangToggle() {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const other = t.locale === "en" ? "ar" : "en";
  return (
    <button type="button" disabled={pending} lang={other} onClick={() => start(async () => { await setLocale(other); router.refresh(); })}
      className="rounded-full px-3 py-2 text-sm font-bold text-blue hover:bg-white/70 disabled:opacity-50">
      {other === "ar" ? "عربي" : "English"}
    </button>
  );
}
