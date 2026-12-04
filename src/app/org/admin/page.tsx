import { redirect } from "next/navigation";

/** The old admin page: its tabs now live in the console menu. */
export default async function AdminRedirect({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  if (sp.tab === "matches") redirect("/org/matches");
  if (sp.tab === "tournaments") redirect("/org/events?all=1");
  redirect(`/org/players?tab=accounts${sp.q ? `&q=${encodeURIComponent(sp.q.slice(0, 60))}` : ""}`);
}
