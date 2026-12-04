"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addChannel, decideAction } from "@/app/actions/org";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import type { RequestView } from "@/lib/data/tournaments";
import { whatsappToUrl } from "@/lib/links/share";
import { Field } from "../auth/LoginFlow";
import { Icon, Ltr } from "../ui";

const r1 = (n: number) => n.toFixed(1);

export function RequestCard({ tournamentId, request: r, waText }: { tournamentId: string; request: RequestView; waText?: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [gone, setGone] = useState<"approve" | "reject" | null>(null);

  const act = (approve: boolean) => {
    setGone(approve ? "approve" : "reject");
    navigator.vibrate?.(10);
    start(async () => { await decideAction(tournamentId, r.entryId, approve); router.refresh(); });
  };

  return (
    <article className={`glass rounded-[22px] p-4 transition-all duration-300 ${gone ? (gone === "approve" ? "translate-x-6 opacity-0" : "-translate-x-6 opacity-0") : ""}`}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-[#e3e9ff] text-sm font-bold text-deep">
          {r.player.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate">{r.player.name}</b>
          <span className="text-xs font-bold text-muted">
            {t.sides[r.player.side]} · <Ltr>{r1(r.player.rating)}</Ltr> · {r.history ? fill(t.org.played, { n: r.history }) : t.org.firstTime}
          </span>
        </div>
      </div>
      <p className="mt-2 text-[13px] text-muted">
        {r.partner ? <>{fill(t.org.with, { name: r.partner.name })} (<Ltr>{r1(r.partner.rating)}</Ltr>) · {fill(t.org.sum, { n: r1(r.player.rating + r.partner.rating) })}</> : t.org.alone}
      </p>
      {r.warnings.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {r.warnings.map(w => <span key={w} className="rounded-full bg-warn-bg px-2.5 py-0.5 text-xs font-bold text-warn">{t.org.flags[w]}</span>)}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        {waText && r.player.phone && (
          <a href={whatsappToUrl(r.player.phone, waText)} target="_blank" rel="noopener" aria-label={t.tpl.send} title={t.tpl.send} className="btn btn-ghost btn-sm"><Icon name="wa" /></a>
        )}
        <button type="button" disabled={pending} onClick={() => act(false)} className="btn btn-ghost btn-sm flex-1"><Icon name="x" /> {t.org.reject}</button>
        <button type="button" disabled={pending} onClick={() => act(true)} className="btn btn-ink btn-sm flex-[2]"><Icon name="check" /> {t.org.approve}</button>
      </div>
    </article>
  );
}

export function ChannelForm({ tournamentId }: { tournamentId: string }) {
  const t = useT();
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="mt-2 flex items-end gap-2" onSubmit={e => {
      e.preventDefault();
      if (!label.trim()) return;
      start(async () => { await addChannel(tournamentId, label); setLabel(""); router.refresh(); });
    }}>
      <div className="min-w-0 flex-1">
        <label htmlFor="ch" className="sr-only">{t.org.channelPh}</label>
        <Field><input id="ch" value={label} maxLength={40} placeholder={t.org.channelPh} onChange={e => setLabel(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none" /></Field>
      </div>
      <button disabled={pending} className="btn btn-ink btn-sm mb-1.5"><Icon name="plus" /> {t.org.add}</button>
    </form>
  );
}
