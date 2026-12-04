import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Sans_Arabic, Orbitron, Plus_Jakarta_Sans } from "next/font/google";
import type { Locale } from "@/i18n";
import { LocaleProvider } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { SITE } from "@/lib/links/share";
import "./globals.css";

const alexandria = Alexandria({ subsets: ["arabic", "latin"], weight: ["600", "700", "800"], variable: "--font-alexandria" });
const plexAr = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-plex-ar" });
const orbitron = Orbitron({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-orbitron" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-jakarta" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    metadataBase: new URL(SITE),
    title: { default: `${t.app.name} · ${t.site.heroKicker}`, template: `%s · ${t.app.name}` },
    description: t.app.tagline,
    appleWebApp: { capable: true, title: t.app.name, statusBarStyle: "default" },
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = {
  themeColor: "#1638E8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** English by default; the header toggle stores the choice in a cookie and flips lang + dir. */
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const t = await getT();
  return (
    <html lang={t.locale} dir={t.dir} className={`${alexandria.variable} ${plexAr.variable} ${jakarta.variable} ${orbitron.variable}`}>
      <body className="min-h-dvh antialiased">
        <LocaleProvider locale={t.locale as Locale}>
          <div className="mesh" aria-hidden="true"><i /><i /><i /></div>
          <div className="relative z-[1] min-h-dvh">{children}</div>
        </LocaleProvider>
      </body>
    </html>
  );
}
