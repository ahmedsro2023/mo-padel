"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { changePasswordAction, setPhotoAction, updateProfileAction, type ProfileDraft } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { resizePhoto } from "@/lib/image/resize";
import { PHONE_FLAG, PHONE_PLACEHOLDER } from "@/lib/region";
import { Field, PasswordInput, Primary } from "../auth/LoginFlow";
import { LevelPicker, SidePicker } from "../pickers";
import { Icon } from "../ui";

type Initial = ProfileDraft & { phone: string; email: string; photoUrl: string | null };

/** Photo, details (name, side, level, mobile, email) and password: three small forms, each saved on its own. */
export function EditProfile({ initial }: { initial: Initial }) {
  const t = useT();
  const router = useRouter();
  const [d, setD] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await updateProfileAction({ name: d.name.trim(), side: d.side, rating: d.rating, phone: d.phone, email: d.email });
      if (!r.ok) return setMsg({ ok: false, text: t.acct.err[r.error] });
      setMsg({ ok: true, text: t.profile.saved });
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-10">
      <PhotoCard initial={initial.photoUrl} name={initial.name} />

      <Card>
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <h2 className="font-bold">{t.profile.details}</h2>
          <div>
            <label htmlFor="en" className="block text-sm font-semibold">{t.auth.name}</label>
            <Field><input id="en" maxLength={40} autoComplete="name" value={d.name} onChange={e => setD({ ...d, name: e.target.value })}
              className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" /></Field>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold">{t.auth.side}</p>
            <SidePicker label={t.auth.side} value={d.side} onChange={side => setD({ ...d, side })} />
          </div>
          <div>
            <label htmlFor="elv" className="mb-1.5 block text-sm font-semibold">{t.auth.level}</label>
            <LevelPicker id="elv" value={d.rating} onChange={rating => setD({ ...d, rating })} />
          </div>
          <div>
            <label htmlFor="eph" className="block text-sm font-semibold">{t.signup.phoneTitle}</label>
            <Field ltr prefix={PHONE_FLAG}><input id="eph" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={PHONE_PLACEHOLDER}
              maxLength={16} value={d.phone} onChange={e => setD({ ...d, phone: e.target.value.replace(/[^\d+٠-٩ ]/g, "") })}
              className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" /></Field>
          </div>
          <div>
            <label htmlFor="eem" className="block text-sm font-semibold">{t.acct.email}</label>
            <Field ltr><input id="eem" type="email" autoComplete="email" placeholder={t.acct.emailPh} maxLength={120} value={d.email}
              onChange={e => setD({ ...d, email: e.target.value })} className="min-w-0 flex-1 bg-transparent py-3.5 text-[17px] outline-none" /></Field>
            <p className="mt-1.5 text-[13px] text-muted">{t.profile.private}</p>
          </div>
          {msg && <p role="status" className={`text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>{msg.text}</p>}
          <Primary pending={pending}>{t.profile.save}</Primary>
        </form>
      </Card>

      <PasswordCard />
    </div>
  );
}

function PhotoCard({ initial, name }: { initial: string | null; name: string }) {
  const t = useT();
  const router = useRouter();
  const [url, setUrl] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const { blob } = await resizePhoto(file, 600, 500_000);
      const f = new FormData();
      f.set("photo", new File([blob], blob.type === "image/webp" ? "me.webp" : "me.jpg", { type: blob.type }));
      const r = await setPhotoAction(f);
      if (!r.ok) throw new Error(r.error);
      setUrl(r.url);
      router.refresh();
    } catch {
      setError(t.acct.err.photo);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-4">
        <span className="relative grid size-20 flex-none place-items-center overflow-hidden rounded-full bg-[#e3e9ff] font-display text-2xl font-extrabold text-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="" className="size-full object-cover" /> : name.split(/\s+/).map(w => w[0]).slice(0, 2).join("")}
          {busy && <span className="absolute inset-0 grid place-items-center bg-white/80 text-xs font-semibold">…</span>}
        </span>
        <div>
          <p className="font-bold">{t.profile.photo}</p>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold">
            <Icon name="camera" className="size-4" /> {t.profile.choosePhoto}
            <input ref={ref} type="file" accept="image/*" className="sr-only" onChange={e => pick(e.target.files?.[0])} />
          </label>
          {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#c42a43]">{error}</p>}
        </div>
      </div>
    </Card>
  );
}

function PasswordCard() {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card>
      <form noValidate onSubmit={e => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await changePasswordAction(current, next);
          if (r.ok) { setMsg({ ok: true, text: t.profile.pwChanged }); setCurrent(""); setNext(""); return; }
          setMsg({ ok: false, text: r.error === "short" ? t.acct.err.password_short : r.error === "same" ? t.profile.pwSame : r.error === "login" ? t.acct.err.login : t.profile.pwWrong });
        });
      }}>
        <h2 className="font-bold">{t.profile.passwordTitle}</h2>
        <label htmlFor="pc" className="mt-3 block text-sm font-semibold">{t.profile.current}</label>
        <PasswordInput id="pc" value={current} onChange={setCurrent} autoComplete="current-password" />
        <label htmlFor="pn" className="mt-3 block text-sm font-semibold">{t.profile.next}</label>
        <PasswordInput id="pn" value={next} onChange={setNext} autoComplete="new-password" />
        {msg && <p role="status" className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-[#c42a43]"}`}>{msg.text}</p>}
        <Primary pending={pending} disabled={!current || !next}>{t.profile.changePw}</Primary>
      </form>
    </Card>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <section className="glass rounded-[26px] p-5">{children}</section>;
}
