import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/auth/LoginPanel";
import { PageHead } from "@/components/console/Kit";
import { AdminResetCard } from "@/components/org/AdminResetCard";
import { ExamplesCard } from "@/components/org/ExamplesCard";
import { getT } from "@/i18n/server";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { getDb } from "@/lib/db/client";
import { exampleCounts } from "@/lib/db/seed-demo";
import { TemplatesForm } from "@/components/org/TemplatesForm";
import { cleanTemplates } from "@/lib/links/templates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.dash.settings, robots: { index: false } };
}

type Tab = "account" | "messages" | "examples" | "admin";

/** Account, WhatsApp messages, example data and admin tools, in tabs. */
export default async function OrgSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getT();
  const org = await currentOrganizer();
  if (!org) redirect("/login?next=/org/settings");
  const db = await getDb();
  const templates = cleanTemplates(org.organizer.messageTemplates);
  const [admin, examples] = await Promise.all([isAdmin(db, org.player.id), exampleCounts(db)]);
  const tabs: [Tab, string][] = [["account", t.con.set.tabAccount], ["messages", t.con.set.tabMessages], ["examples", t.con.set.tabExamples], ...(admin ? [["admin", t.con.set.tabAdmin] as [Tab, string]] : [])];
  const asked = (await searchParams).tab;
  const tab: Tab = tabs.some(([k]) => k === asked) ? (asked as Tab) : "account";

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 md:px-8">
      <PageHead title={t.con.set.title} sub={t.con.set.sub} />
      <nav aria-label={t.con.set.title} className="no-scrollbar flex w-fit max-w-full overflow-x-auto rounded-xl bg-ink/[.06] p-1">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/org/settings?tab=${k}`} aria-current={k === tab ? "page" : undefined}
            className="flex-none rounded-lg px-3 py-1.5 text-[13px] font-semibold aria-[current=page]:bg-white aria-[current=page]:shadow-sm">{label}</Link>
        ))}
      </nav>
      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        {tab === "account" && <ChangePasswordForm />}
        {tab === "examples" && <ExamplesCard counts={examples} />}
        {tab === "admin" && admin && <AdminResetCard />}
        {tab === "messages" && <div className="md:col-span-2"><TemplatesForm initial={templates ?? {}} /></div>}
      </div>
    </main>
  );
}
