import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import { Header } from "@/components/Header";
import { SITE } from "@/lib/links/share";
import { t } from "@/i18n";
import "./globals.css";

const alexandria = Alexandria({ subsets: ["arabic", "latin"], weight: ["600", "700", "800"], variable: "--font-alexandria" });
const plexAr = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-plex-ar" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-jakarta" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: t.app.name, template: `%s · ${t.app.name}` },
  description: t.app.tagline,
  appleWebApp: { capable: true, title: t.app.name, statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1638E8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${alexandria.variable} ${plexAr.variable} ${jakarta.variable}`}>
      <body className="min-h-dvh antialiased">
        <div className="mesh" aria-hidden="true"><i /><i /><i /></div>
        <div className="shell mx-auto min-h-dvh max-w-[480px]">
          <Header />
          {children}
        </div>
      </body>
    </html>
  );
}
