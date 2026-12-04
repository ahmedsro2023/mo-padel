import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, Ltr, type IconName } from "@/components/ui";

/** Page title row inside the console. */
export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-extrabold">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A flat white panel with an optional title row. */
export function Panel({ title, action, children, className = "", pad = true }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean;
}) {
  return (
    <section className={`rounded-2xl border border-ink/[.08] bg-white ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-ink/[.06] px-5 py-3.5">
          <h2 className="text-[15px] font-bold">{title}</h2>
          {action}
        </div>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}

/** One number with what it means, and how it moved. */
export function Kpi({ label, value, icon, note, trend, href }: {
  label: string; value: ReactNode; icon: IconName; note?: ReactNode; trend?: "up" | "down" | null; href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        <span className="grid size-8 place-items-center rounded-lg bg-blue/[.07] text-blue"><Icon name={icon} className="size-[18px]" /></span>
      </div>
      <p className="mt-2 font-display text-[30px] leading-none font-extrabold"><Ltr>{value}</Ltr></p>
      {note && (
        <p className={`mt-2 text-xs font-semibold ${trend === "up" ? "text-ok" : trend === "down" ? "text-[#c42a43]" : "text-muted"}`}>{note}</p>
      )}
    </>
  );
  const cls = "block rounded-2xl border border-ink/[.08] bg-white p-4";
  return href ? <Link href={href} className={`${cls} transition-colors hover:border-blue/40`}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Bars over time; the last bar (now) is drawn in neon. */
export function Bars({ data, label }: { data: { key: string; label: string; n: number }[]; label: string }) {
  const max = Math.max(1, ...data.map(d => d.n));
  return (
    <figure aria-label={label}>
      <div className="flex h-44 items-end gap-1.5" dir="ltr">
        {data.map((d, i) => (
          <div key={d.key} className="group relative flex h-full flex-1 flex-col justify-end">
            <span className="num mb-1 text-center text-[11px] font-bold text-muted opacity-0 group-hover:opacity-100">{d.n}</span>
            <div className={`rounded-t-md ${i === data.length - 1 ? "bg-neon" : "bg-blue"}`} style={{ height: `${Math.max(d.n ? 6 : 2, (d.n / max) * 100)}%`, opacity: d.n ? 1 : 0.15 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 border-t border-ink/[.06] pt-1.5" dir="ltr">
        {data.map((d, i) => <span key={d.key} className="flex-1 text-center text-[11px] text-muted">{i % 2 === data.length % 2 ? d.label : ""}</span>)}
      </div>
    </figure>
  );
}

/** A single bar split into parts, with a legend. */
export function Split({ parts }: { parts: { label: string; n: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-ink/[.06]">
        {total > 0 && parts.map(p => p.n > 0 && <div key={p.label} className={p.color} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <ul className="mt-3 grid gap-2">
        {parts.map(p => (
          <li key={p.label} className="flex items-center gap-2 text-sm">
            <span className={`size-2.5 rounded-full ${p.color}`} />
            <span className="flex-1">{p.label}</span>
            <b className="num" dir="ltr">{p.n}</b>
            <span className="num w-10 text-end text-xs text-muted" dir="ltr">{total ? Math.round((p.n / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Empty state inside a panel: what goes here and what to do. */
export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-3 py-8 text-center">
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

/** "Real data / With examples" switch for pages that count things. */
export function ScopeSwitch({ examples, path, real, withEx }: { examples: boolean; path: string; real: string; withEx: string }) {
  const sep = path.includes("?") ? "&" : "?";
  const cls = "rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=true]:bg-white aria-[current=true]:shadow-sm";
  return (
    <div className="flex rounded-xl bg-ink/[.06] p-1">
      <Link href={`${path}${sep}ex=0`} aria-current={!examples} className={cls}>{real}</Link>
      <Link href={`${path}${sep}ex=1`} aria-current={examples} className={cls}>{withEx}</Link>
    </div>
  );
}
