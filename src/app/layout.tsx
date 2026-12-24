import type { Metadata } from "next";
import { Inter, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";
import { getSessionUser } from "@/lib/session";
import { defaultHome } from "@/modules/identity/auth.service";
import { AppChrome } from "@/components/app-chrome";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ToastProvider } from "@/components/ui/toast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "600"],
  variable: "--font-noto-ethiopic",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: "TeraHub: appointments and queues in Hawassa",
    template: "%s · TeraHub",
  },
  description:
    "Discover services, book appointments, and manage your place in the queue across Hawassa. Real availability, verified institutions.",
  applicationName: "TeraHub",
  formatDetection: { telephone: false },
  openGraph: {
    title: "TeraHub",
    description:
      "Discover services, book appointments, and manage your place in the queue. Real availability, verified institutions.",
    type: "website",
    siteName: "TeraHub",
    images: [{ url: "/terahub-share.png", width: 1200, height: 630, alt: "TeraHub" }],
    locale: "en_ET",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const home = user ? await defaultHome(user.id, user.isPlatformAdmin) : "/";
  const staff = home === "/dashboard";

  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoEthiopic.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-brand"
        >
          Skip to content
        </a>
        <ToastProvider>
          <AppChrome
            header={<SiteHeader user={user} staff={staff} />}
            footer={staff || user?.isPlatformAdmin ? null : <SiteFooter />}
          >
            {children}
          </AppChrome>
        </ToastProvider>
      </body>
    </html>
  );
}
