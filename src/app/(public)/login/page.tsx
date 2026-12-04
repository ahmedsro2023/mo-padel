import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlayerAuthPanel } from "@/components/auth/LoginPanel";
import { LoginShell } from "@/components/auth/LoginShell";
import { getT } from "@/i18n/server";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.site.loginPlayer };
}

/** Only same-site paths, so a crafted ?next= can't send people elsewhere. */
const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const t = await getT();
  const next = safeNext((await searchParams).next);
  if (await currentPlayer()) redirect(next ?? ((await currentOrganizer()) ? "/org" : "/me"));
  return (
    <LoginShell photo={PHOTOS.hitting} title={t.me.loginTitle} sub={t.me.loginSub}>
      <PlayerAuthPanel start="login" next={next} />
    </LoginShell>
  );
}
