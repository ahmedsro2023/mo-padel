import Link from "next/link";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Container } from "@/components/ui";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col">
    <SiteHeader />
    <Container className="mt-6 flex-1">
      <main className="glass rounded-[26px] p-8 text-center">
        <h1 className="text-2xl font-extrabold">{t.notFound.title}</h1>
        <p className="mt-2 text-sm text-muted">{t.notFound.sub}</p>
        <Link href="/tournaments" className="btn btn-ink mt-5">{t.notFound.cta}</Link>
      </main>
    </Container>
    <SiteFooter />
    </div>
  );
}
