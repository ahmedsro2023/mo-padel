import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OrgLoginForm } from "@/components/auth/LoginPanel";
import { LoginShell } from "@/components/auth/LoginShell";
import { getT } from "@/i18n/server";
import { currentOrganizer } from "@/lib/auth/current";
import { PHOTOS } from "@/lib/data/photos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.orgAuth.title, robots: { index: false } };
}

export default async function OrgLoginPage() {
  const t = await getT();
  if (await currentOrganizer()) redirect("/org");
  return (
    <LoginShell photo={PHOTOS.indoor} title={t.site.orgTitle} sub={t.site.orgSub}>
      <OrgLoginForm />
      <p className="mt-6 border-t border-ink/10 pt-4 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-blue underline">{t.orgAuth.notYou}</Link>
      </p>
    </LoginShell>
  );
}
