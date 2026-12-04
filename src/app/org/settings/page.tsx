import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/components/auth/LoginPanel";
import { AdminResetCard } from "@/components/org/AdminResetCard";
import { ExamplesCard } from "@/components/org/ExamplesCard";
import { Container, Icon } from "@/components/ui";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { exampleCounts } from "@/lib/db/seed-demo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.dash.settings, robots: { index: false } };
}

/** Account and housekeeping, kept off the dashboard. */
export default async function OrgSettingsPage() {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org/settings");
  const db = await getDb();
  const [admin, examples] = await Promise.all([isAdmin(db, org.player.id), exampleCounts(db)]);
  return (
    <main>
      <Container className="mt-4">
        <Link href="/org" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="chevron" className="size-4 ltr:rotate-180" /> {t.org.dashTitle}</Link>
        <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-extrabold">{t.dash.settings}</h1>
          <form action={logout}><button className="btn btn-ghost btn-sm">{t.auth.logout}</button></form>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <ChangePasswordForm />
          <ExamplesCard counts={examples} />
          {admin && <AdminResetCard />}
        </div>
      </Container>
    </main>
  );
}
