"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { copyEventAction, publishAction } from "@/app/actions/org";
import { Field } from "@/components/auth/LoginFlow";
import { useT } from "@/i18n/client";

/** Publish a draft, duplicate the event, or add a category (another level or time of the same event). */
export function EventTools({ id, draft }: { id: string; draft: boolean }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [time, setTime] = useState("20:00");
  const [err, setErr] = useState<string | null>(null);

  return (
    <section className="glass rounded-[26px] p-5">
      <h2 className="font-bold">{t.ev.tools}</h2>
      {draft && (
        <div className="mt-3 rounded-2xl bg-neon/30 p-3.5">
          <p className="text-sm">{t.ev.draftNote}</p>
          <button type="button" disabled={pending} className="btn btn-ink btn-sm mt-2 w-full disabled:opacity-50"
            onClick={() => start(async () => { await publishAction(id); router.refresh(); })}>{t.ev.publishNow}</button>
        </div>
      )}

      <p className="mt-4 text-[13px] text-muted">{t.ev.duplicateSub}</p>
      <button type="button" disabled={pending} className="btn btn-ghost btn-sm mt-2 w-full disabled:opacity-50"
        onClick={() => start(async () => { await copyEventAction(id); })}>{t.ev.duplicate}</button>

      <form noValidate className="mt-5 border-t border-ink/10 pt-4" onSubmit={e => {
        e.preventDefault();
        setErr(null);
        start(async () => {
          const r = await copyEventAction(id, { name, time });
          if (r && !r.ok) setErr(r.error === "category" ? t.ev.err.category : t.admin.forbidden);
        });
      }}>
        <b className="block text-sm">{t.ev.addCategory}</b>
        <p className="mt-1 text-[13px] text-muted">{t.ev.addCategorySub}</p>
        <label htmlFor="cat-name" className="mt-3 block text-sm font-semibold">{t.ev.categoryName}</label>
        <Field><input id="cat-name" value={name} maxLength={30} placeholder={t.ev.categoryPh} onChange={e => setName(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        <label htmlFor="cat-time" className="mt-3 block text-sm font-semibold">{t.ev.categoryTime}</label>
        <Field ltr><input id="cat-time" type="time" value={time} onChange={e => setTime(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></Field>
        {err && <p role="alert" className="mt-2 text-sm font-semibold text-[#c42a43]">{err}</p>}
        <button disabled={pending || name.trim().length < 2} className="btn btn-neon btn-sm mt-3 w-full disabled:opacity-50">{pending ? "…" : t.ev.add}</button>
      </form>
    </section>
  );
}
