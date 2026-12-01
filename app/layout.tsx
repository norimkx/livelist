import type { Metadata, Viewport } from "next";
import { Noto_Sans_JP } from "next/font/google";

import "./globals.css";
import { cn } from "@/lib/utils";
import { ToastProvider } from "@/components/ui/toast-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavBar } from "@/components/nav-bar";
import { BottomNav } from "@/components/bottom-nav";
import { Footer } from "@/components/footer";
import { InAppNavigationTracker } from "@/components/in-app-navigation";
import { getCurrentUser } from "@/lib/session";

const notoSansJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto-sans-jp",
});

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
      <body className={cn(notoSansJp.variable, "font-sans antialiased min-h-screen")}>
        <InAppNavigationTracker />
        <TooltipProvider>
          <ToastProvider>
            <NavBar isAdmin={isAdmin} />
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
