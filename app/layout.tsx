import type { Metadata, Viewport } from "next";

import "./globals.css";
import { ToastProvider } from "@/components/ui/toast-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavBar } from "@/components/nav-bar";
import { PublicHeader } from "@/components/public-header";
import { BottomNav } from "@/components/bottom-nav";
import { Footer } from "@/components/footer";
import { InAppNavigationTracker } from "@/components/in-app-navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "LiveList | ライブ・イベント参加記録",
  description: "ライブ・イベントの参加記録を管理し、ics配信でカレンダー連携できるアプリ",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LiveList",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  viewportFit: "cover",
  maximumScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "ADMIN";

  return (
    <html lang="ja" suppressHydrationWarning>
      <body className="font-sans antialiased min-h-screen">
        <InAppNavigationTracker />
        <TooltipProvider>
          <ToastProvider>
            <NavBar isAdmin={isAdmin} />
            <PublicHeader signedIn={user !== null} />
            <main className="container pt-6 pb-24 sm:pb-6">
              {children}
              <Footer />
            </main>
            <BottomNav isAdmin={isAdmin} />
          </ToastProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
