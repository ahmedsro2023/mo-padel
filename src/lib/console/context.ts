import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth/accounts";
import { currentOrganizer } from "@/lib/auth/current";
import { listAllTournaments, listByOrganizer } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";

/**
 * Who is using the console and which events it covers. The admin sees every organizer's events.
 * Example events count only when asked (`ex=1`), or when there are no real ones yet.
 */
export async function consoleContext(next: string, ex?: string) {
  const org = await currentOrganizer();
  if (!org) redirect(`/login?next=${encodeURIComponent(next)}`);
  const db = await getDb();
  const admin = await isAdmin(db, org.player.id);
  const all = admin ? await listAllTournaments() : await listByOrganizer(org.player.id);
  const real = all.filter(t => !t.example);
  const examples = ex === "1" ? true : ex === "0" ? false : real.length === 0;
  return { org, db, admin, tours: examples ? all : real, examples, hasExamples: all.length > real.length };
}
