import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "زاد مسلم — Zad Muslim",
  description: "زادك في كل يوم — Your Daily Spiritual Provision",
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "زاد مسلم",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0B0F1A",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-zad-midnight text-text-primary antialiased">
        {/* FIX: Skip navigation link for WCAG 2.4.1 accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-zad-gold focus:text-zad-navy focus:font-bold focus:rounded-lg focus:shadow-lg"
        >
          تخطي إلى المحتوى الرئيسي
        </a>
        <Providers>
          <main id="main-content">
            {children}
          </main>
          <Toaster richColors position="top-center" />
        </Providers>
      </body>
    </html>
  );
}
