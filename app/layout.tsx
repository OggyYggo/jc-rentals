import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { SITE_URL } from "@/lib/site-url";
import { Inter, Work_Sans } from "next/font/google";
import "./globals.css";
import { ConnectionProvider, OfflineBanner } from "@/lib/connection/provider";
import { PageHeader, PageRefreshProvider } from "@/components/layout/PageHeader";
import { Header } from "@/components/header";
import { PushOptInPrompt } from "@/components/notifications/push-opt-in-prompt";
import { NotificationSoundProvider } from "@/components/notifications/sound";
import { TopProgressBar } from "@/components/loading/TopProgressBar";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { SWRegister } from "@/components/pwa/sw-register";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
});

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#0A47B1" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Kuyog Bohol: Car Rental in Bohol, Self-Drive and With Driver",
    template: "%s | Kuyog Bohol",
  },
  applicationName: "Kuyog Bohol",
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Kuyog Bohol", statusBarStyle: "default" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      data-scroll-behavior="smooth"
      lang="en"
      className={`${inter.variable} ${workSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ConnectionProvider>
          <TopProgressBar />
          <PageRefreshProvider>
            <Header connectionBanner={<OfflineBanner />} />
            <PageHeader surface="site" />
            <Suspense fallback={null}><InstallPrompt /></Suspense>
            <NotificationSoundProvider>{children}</NotificationSoundProvider>
          </PageRefreshProvider>
          <PushOptInPrompt />
          <SWRegister />
        </ConnectionProvider>
      </body>
    </html>
  );
}
