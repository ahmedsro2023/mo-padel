import { redirect } from "next/navigation";

/** Moved: open matches are edited from the console's Open matches page. */
export default async function AdminMatchRedirect({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/org/matches/${(await params).id}`);
}
