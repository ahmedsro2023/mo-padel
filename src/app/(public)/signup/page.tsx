import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlayerAuthPanel } from "@/components/auth/LoginPanel";
import { LoginShell } from "@/components/auth/LoginShell";
import { getT } from "@/i18n/server";
import { currentPlayer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.signup.title };
}

const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/tournaments");

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const t = await getT();
  const next = safeNext((await searchParams).next);
  if (await currentPlayer()) redirect(next);
  return (
    <LoginShell photo={PHOTOS.player} title={t.signup.title} sub={t.signup.sub}>
      <PlayerAuthPanel start="signup" next={next} />
    </LoginShell>
  );
}
