import { MobileTabBar } from "@/components/site/NavLinks";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { currentOrganizer, currentPlayer } from "@/lib/auth/current";

/** The public site: header, footer and the phone tab bar. The organizer console has its own shell. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const me = await currentPlayer();
  const org = me ? await currentOrganizer() : null;
  return (
    <div className="site flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <MobileTabBar loggedIn={!!me} organizer={!!org} />
    </div>
  );
}
