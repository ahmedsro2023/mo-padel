import { redirect } from "next/navigation";

/** Organizers log in on the same page as players; their account opens the dashboard. */
export default function OrgLoginPage() {
  redirect("/login?next=/org");
}
