import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";

import "./globals.css";
import { cn } from "@/lib/utils";
import { ToastProvider } from "@/components/ui/toast-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavBar } from "@/components/nav-bar";

const notoSansJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto-sans-jp",
});

export const metadata: Metadata = {
  title: "LiveList | ライブ・イベント参加記録",
  description: "ライブ・イベントの参加記録を管理し、ics配信でカレンダー連携できるアプリ",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body className={cn(notoSansJp.variable, "font-sans antialiased min-h-screen bg-muted/30")}>
        <TooltipProvider>
          <ToastProvider>
            <NavBar />
            <main className="container py-6">{children}</main>
          </ToastProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
