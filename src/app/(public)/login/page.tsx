import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PlayerAuthPanel } from "@/components/auth/LoginPanel";
import { LoginShell } from "@/components/auth/LoginShell";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.site.loginPlayer };
}

/** Only same-site paths, so a crafted ?next= can't send people elsewhere. */
const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/me");

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const t = await getT();
  const next = safeNext((await searchParams).next);
  if (await currentPlayer()) redirect(next);
  return (
    <LoginShell photo={PHOTOS.hitting} title={t.me.loginTitle} sub={t.me.loginSub}>
      <PlayerAuthPanel start="login" next={next} />
      <p className="mt-6 border-t border-ink/10 pt-4 text-center text-sm text-muted">
        <Link href="/org/login" className="font-semibold text-blue underline">{t.site.heroOrganizer}</Link>
      </p>
    </LoginShell>
  );
}
