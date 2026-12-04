"use client";

import { fillTemplate } from "@/lib/links/templates";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { invitePartnerAction, withdrawAction } from "@/app/actions/apply";
import { fill } from "@/i18n";
import { useT } from "@/i18n/client";
import type { MyStatus } from "@/lib/apply/service";
import { whatsappShareUrl } from "@/lib/links/share";
import { Icon } from "./ui";

type Step = { state: "done" | "now" | "todo" | "bad"; title: string; sub: string };

export function StatusCard({ status: s, tournament, meName, inviteUrl: givenInvite, canWithdraw }: {
  status: MyStatus;
  tournament: { id: string; name: string; inviteTemplate?: string | null };
  meName: string;
  inviteUrl: string | null;
  canWithdraw: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [newInvite, setNewInvite] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const inviteUrl = givenInvite ?? newInvite;
  // no partner yet (signed up solo, or the partner left): let them invite one
  const canInvite = canWithdraw && s.playType !== "social" && !s.partner && s.entryStatus !== "rejected" && !inviteUrl;
  const askInvite = () => start(async () => {
    setErr(null);
    const r = await invitePartnerAction(tournament.id);
    if (r.ok) setNewInvite(r.inviteUrl); else setErr(t.my.actionErr);
  });

  const steps: Step[] = [{ state: "done", title: t.my.applied, sub: tournament.name }];
  if (s.playType === "social") {
    // social: in at once, nothing to wait for but the day itself
    steps.push({ state: s.entryStatus === "approved" ? "done" : "bad", title: s.entryStatus === "approved" ? t.play.inTitle : t.my.rejected, sub: t.play.inSub });
    steps.push({ state: "todo", title: t.play.mixed, sub: t.play.mixedSub });
  } else if (s.mode === "solo") steps.push({ state: "now", title: t.my.solo, sub: t.my.soloSub });
  else if (!s.partner) steps.push({ state: "now", title: t.my.waitingPartner, sub: t.my.waitingPartnerSub });
  else steps.push({ state: "done", title: fill(t.my.partnerOk, { name: s.partner.name }), sub: t.my.partnerOkSub });

  if (s.playType === "social") { /* steps already complete */ }
  else if (s.entryStatus === "rejected") steps.push({ state: "bad", title: t.my.rejected, sub: t.my.rejectedSub });
  else if (s.entryStatus === "pending") steps.push({ state: "now", title: t.my.reviewing, sub: t.my.reviewingSub });
  else steps.push({ state: "done", title: t.my.approved, sub: t.my.approvedSub });

  if (s.playType === "social") { /* no teams before the day */ }
  else if (s.team?.status === "in") steps.push({ state: "done", title: t.my.inTeam, sub: fill(t.my.inTeamSub, { side: t.sides[s.team.mySide] }) });
  else if (s.team?.status === "waitlist") steps.push({ state: "now", title: t.my.waitlist, sub: t.my.waitlistSub });
  if (s.playType !== "social") steps.push({ state: "todo", title: t.my.draw, sub: t.my.drawSub });

  const pill = s.entryStatus === "rejected" ? [t.my.isRejected, "bg-[#fde7ea] text-[#c42a43]"]
    : s.team?.status === "in" ? [t.my.team, "bg-ok-bg text-ok"]
    : s.team?.status === "waitlist" ? [t.my.onWaitlist, "bg-warn-bg text-warn"]
    : s.entryStatus === "approved" ? [t.my.approved, "bg-ok-bg text-ok"]
    : [t.my.pending, "bg-warn-bg text-warn"];

  const copy = async () => {
    if (!inviteUrl) return;
    try { await navigator.clipboard.writeText(inviteUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt(t.share.copyFallback, inviteUrl); }
  };

  return (
    <section aria-label={t.my.title} className="glass rounded-[26px] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">{t.my.title}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${pill[1]}`}>{pill[0]}</span>
      </div>
      <ol>
        {steps.map((st, i) => (
          <li key={i} className="relative grid grid-cols-[26px_1fr] gap-3 pb-4 last:pb-0">
            {i < steps.length - 1 && <span className="absolute start-3 top-7 bottom-0 w-0.5 bg-ink/10" aria-hidden="true" />}
            <span className={`grid size-[26px] place-items-center rounded-full text-xs font-bold ${
              st.state === "done" ? "bg-ok text-white" : st.state === "now" ? "bg-blue text-white shadow-[0_0_0_5px_rgb(22_56_232/0.15)]"
              : st.state === "bad" ? "bg-[#c42a43] text-white" : "bg-ink/10 text-muted"}`}>
              {st.state === "done" ? <Icon name="check" className="size-3.5" /> : st.state === "bad" ? <Icon name="x" className="size-3.5" /> : <bdi dir="ltr">{i + 1}</bdi>}
            </span>
            <div><b className="block text-[15px]">{st.title}</b><span className="text-[13px] text-muted">{st.sub}</span></div>
          </li>
        ))}
      </ol>

      {inviteUrl && (
        <div className="mt-4 flex gap-2">
          <a href={whatsappShareUrl(fillTemplate(tournament.inviteTemplate || t.apply.inviteText, { name: meName, event: tournament.name, link: inviteUrl }))}
            target="_blank" rel="noopener" className="btn btn-neon btn-sm flex-1"><Icon name="wa" /> {t.apply.sendInvite}</a>
          <button type="button" onClick={copy} className="btn btn-ghost btn-sm" aria-label={t.share.copy}>
            <Icon name={copied ? "check" : "copy"} />
          </button>
        </div>
      )}

      {canInvite && (
        <div className="mt-4 rounded-2xl bg-blue/[.07] p-3.5">
          <p className="text-sm">{t.my.inviteHint}</p>
          <button type="button" disabled={pending} onClick={askInvite} className="btn btn-neon btn-sm mt-3 w-full disabled:opacity-60"><Icon name="wa" /> {t.my.invitePartner}</button>
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-[#c42a43]">{err}</p>}

      {canWithdraw && s.entryStatus !== "rejected" && (confirm ? (
        <div className="mt-4 rounded-2xl bg-warn-bg p-3.5 text-sm text-[#6b3d00]">
          <p>{t.my.withdrawConfirm}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={pending} className="btn btn-ink btn-sm flex-1"
              onClick={() => start(async () => {
                const r = await withdrawAction(tournament.id);
                setConfirm(false);
                if (r && !r.ok) setErr(r.error === "locked" ? t.my.withdrawLocked : t.my.actionErr);
                router.refresh();
              })}>
              {t.my.withdrawYes}
            </button>
            <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={() => setConfirm(false)}>{t.my.cancel}</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="mt-4 w-full text-center text-sm text-muted underline">
          {t.my.withdraw}
        </button>
      ))}
    </section>
  );
}
