import Link from "next/link";
import { t } from "@/i18n";

export function Header() {
  return (
    <header className="glass sticky top-[calc(env(safe-area-inset-top)+10px)] z-30 my-2.5 flex items-center justify-between rounded-full py-2 ps-4 pe-2">
      <Link href="/" className="flex items-baseline gap-2 font-display text-xl font-extrabold tracking-tight" aria-label={t.app.name}>
        <span dir="ltr">mo<b className="text-blue">padel</b></span>
        <small className="text-xs font-semibold text-muted">{t.app.name}</small>
      </Link>
    </header>
  );
}
