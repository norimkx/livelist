"use client";

import * as React from "react";
import { Copy, Check, CalendarPlus } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast-provider";

const subscribeNoop = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function IcsSubscribeCard({ calendarFeedToken }: { calendarFeedToken: string }) {
  const [copied, setCopied] = React.useState(false);
  // The origin is only known in the browser; "" during SSR/hydration.
  const origin = React.useSyncExternalStore(subscribeNoop, getOrigin, getServerOrigin);
  const url = origin ? `${origin}/api/calendar/${calendarFeedToken}.ics` : "";
  const { toast } = useToast();

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast("URLをコピーしました", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("コピーに失敗しました", "error");
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 space-y-0">
        <CalendarPlus className="h-4 w-4 text-primary" />
        <CardTitle className="text-sm font-semibold text-foreground">
          カレンダー購読 (ics)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          このURLをGoogleカレンダーやAppleカレンダーの「URLで追加」に登録すると、参加記録が自動で同期されます。
        </p>
        <div className="flex gap-2">
          <Input value={url} readOnly className="font-mono text-xs" />
          <Button type="button" variant="outline" size="icon" onClick={handleCopy} aria-label="URLをコピー">
            {copied ? <Check className="h-4 w-4 text-emerald-500 dark:text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
