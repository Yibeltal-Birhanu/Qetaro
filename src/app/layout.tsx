import type { Metadata } from "next";
import { Inter, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";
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
    default: "Qetaro: appointments and queues in Hawassa",
    template: "%s · Qetaro",
  },
  description:
    "Discover services, book appointments, and manage your place in the queue across Hawassa. Real availability, verified institutions.",
  applicationName: "Qetaro",
  formatDetection: { telephone: false },
  openGraph: {
    title: "Qetaro",
    description:
      "Discover services, book appointments, and manage your place in the queue. Real availability, verified institutions.",
    type: "website",
    locale: "en_ET",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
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
          <AppChrome header={<SiteHeader />} footer={<SiteFooter />}>
            {children}
          </AppChrome>
        </ToastProvider>
      </body>
    </html>
  );
}
