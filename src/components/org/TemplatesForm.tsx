"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveTemplatesAction } from "@/app/actions/org";
import { ShareMessageField } from "@/components/org/ShareMessageField";
import { useT } from "@/i18n/client";
import { TEMPLATE_KEYS, TEMPLATE_PLACEHOLDERS, type MessageTemplates, type TemplateKey } from "@/lib/links/templates";

/** The organizer's four WhatsApp templates, each with chips, a live preview and reset to default. */
export function TemplatesForm({ initial }: { initial: MessageTemplates }) {
  const t = useT();
  const router = useRouter();
  const [v, setV] = useState<Record<TemplateKey, string>>({ announce: "", invite: "", approved: "", match: "", ...initial });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const defaults: Record<TemplateKey, string> = {
    announce: "", invite: t.apply.inviteText, approved: t.tpl.approvedText, match: t.matches.shareText,
  };

  return (
    <form noValidate className="rounded-2xl border border-ink/[.08] bg-white p-5" onSubmit={e => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const r = await saveTemplatesAction(v);
        if (r.ok) { setMsg({ ok: true, text: t.tpl.saved }); router.refresh(); return; }
        setMsg({ ok: false, text: r.error === "forbidden" ? t.tpl.forbidden : t.tpl.err });
      });
    }}>
      <h2 className="text-[15px] font-bold">{t.tpl.title}</h2>
      <p className="mt-1 text-sm text-muted">{t.tpl.intro}</p>
      {TEMPLATE_KEYS.map(k => (
        <div key={k} className="mt-6 border-t border-ink/[.06] pt-2">
          <ShareMessageField id={`tpl-${k}`} title={t.tpl.keys[k].title} sub={t.tpl.keys[k].sub} value={v[k]}
            onChange={x => setV(o => ({ ...o, [k]: x }))} keys={TEMPLATE_PLACEHOLDERS[k]} sample={t.tpl.sample}
            placeholder={defaults[k] || undefined} />
        </div>
      ))}
      {msg && <p role="status" className={`mt-4 text-sm font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>{msg.text}</p>}
      <button disabled={pending} className="btn btn-neon mt-5 disabled:opacity-50">{pending ? "…" : t.tpl.save}</button>
    </form>
  );
}
