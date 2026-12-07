"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/public-paths";
import { getRegistrationOptions, verifyRegistration } from "@/app/actions/auth";

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite") ?? undefined;

  const [username, setUsername] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(null);
  const [copied, setCopied] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const optionsResult = await getRegistrationOptions(username, inviteToken);
      if (!optionsResult.ok) {
        setError(optionsResult.error);
        return;
      }

      const response = await startRegistration({ optionsJSON: optionsResult.data });
      const result = await verifyRegistration(response);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setRecoveryCodes(result.data.recoveryCodes);
    } catch (e) {
      setError("パスキーの登録に失敗しました。もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyRecoveryCodes() {
    if (!recoveryCodes) return;
    await navigator.clipboard.writeText(recoveryCodes.join("\n"));
    setCopied(true);
  }

  if (recoveryCodes) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>リカバリーコードを保存してください</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              機種変更やパスキー紛失時にアカウントを復旧するためのコードです。
              <strong className="text-foreground">この画面を閉じると二度と表示されません。</strong>
              安全な場所に保存してください。
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-4 font-mono text-sm">
              {recoveryCodes.map((code) => (
                <div key={code}>{code}</div>
              ))}
            </div>
            <Button type="button" variant="outline" className="w-full" onClick={handleCopyRecoveryCodes}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "コピーしました" : "コピーする"}
            </Button>
            <Button type="button" className="w-full" onClick={() => router.push("/")}>
              保存しました。続ける
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>LiveList アカウント登録</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="username">ユーザー名</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="英数字・_・- で3〜20文字"
                autoFocus
              />
              {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={submitting || !username}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              パスキーを登録
            </Button>
            <p className="text-xs text-muted-foreground">
              登録すると、
              <Link href={TERMS_PATH} className="underline underline-offset-2">
                利用規約
              </Link>
              と
              <Link href={PRIVACY_PATH} className="underline underline-offset-2">
                プライバシーポリシー
              </Link>
              に同意したものとみなします。
            </p>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            <Link href="/about" className="underline underline-offset-2">
              LiveList とは?
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
