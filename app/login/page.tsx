"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import { startAuthentication } from "@simplewebauthn/browser";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticationOptions, verifyAuthentication } from "@/app/actions/auth";
import { NEXT_QUERY_PARAM, safeNextPath } from "@/lib/next-path";

export default function LoginPage() {
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleLogin() {
    setSubmitting(true);
    setError(null);
    try {
      const optionsResult = await getAuthenticationOptions();
      if (!optionsResult.ok) {
        setError(optionsResult.error);
        return;
      }

      const response = await startAuthentication({ optionsJSON: optionsResult.data });
      const result = await verifyAuthentication(response);
      if (!result.ok) {
        setError(result.error ?? "ログインに失敗しました");
        return;
      }
      // Full navigation (not router.push) so the new session cookie is
      // picked up by the proxy and every Server Component on the next load.
      // ?next= is set by proxy.ts; read at click time rather than via
      // useSearchParams so this static page needs no Suspense boundary.
      const next = new URLSearchParams(window.location.search).get(NEXT_QUERY_PARAM);
      window.location.href = safeNextPath(next);
    } catch (e) {
      setError("パスキーによるログインに失敗しました。もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>LiveList ログイン</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <Button type="button" className="w-full" disabled={submitting} onClick={handleLogin}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            パスキーでログイン
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/recover" className="underline underline-offset-2">
              パスキーを紛失した場合はこちら
            </Link>
          </p>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/register" className="underline underline-offset-2">
              アカウントをお持ちでない方はこちらから登録
            </Link>
          </p>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/about" className="underline underline-offset-2">
              LiveList とは?
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
