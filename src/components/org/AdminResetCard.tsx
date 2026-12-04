"use client";

import { useState, useTransition } from "react";
import { adminResetAction } from "@/app/actions/auth";
import { Field, Primary } from "@/components/auth/LoginFlow";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";

/** Admin only: give a player a new temporary password, shown once, to send them on WhatsApp. */
export function AdminResetCard() {
  const t = useT();
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form noValidate className="glass rounded-[26px] p-5" onSubmit={e => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const r = await adminResetAction(phone);
        if (r.ok) { setMsg({ ok: true, text: fill(t.admin.done, { name: r.name, temp: r.temp }) }); setPhone(""); return; }
        setMsg({ ok: false, text: t.admin[r.error] });
      });
    }}>
      <h2 className="font-bold">{t.admin.resetTitle}</h2>
      <p className="mt-1 text-[13px] text-muted">{t.admin.resetSub}</p>
      <label htmlFor="ar1" className="mt-3 block text-sm font-semibold">{t.admin.phone}</label>
      <Field ltr>
        <input id="ar1" type="tel" inputMode="tel" autoComplete="off" placeholder="05X XXX XXXX" value={phone}
          onChange={e => setPhone(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" />
      </Field>
      {msg && (
        <div role="status" className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>
          <p className="select-all" dir="auto">{msg.text}</p>
          {msg.ok && <p className="mt-1 font-normal text-muted">{t.admin.doneSub}</p>}
        </div>
      )}
      <Primary pending={pending} disabled={!phone}>{t.admin.reset}</Primary>
    </form>
  );
}
