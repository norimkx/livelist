"use client";

import * as React from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  completeRecovery,
  getRecoveryRegistrationOptions,
  verifyRecoveryCode,
} from "@/app/actions/auth";

export default function RecoverPage() {
  const [step, setStep] = React.useState<"code" | "passkey">("code");
  const [username, setUsername] = React.useState("");
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await verifyRecoveryCode(username, code);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setStep("passkey");
    } catch (e) {
      setError("確認に失敗しました。もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterNewPasskey() {
    setSubmitting(true);
    setError(null);
    try {
      const optionsResult = await getRecoveryRegistrationOptions();
      if (!optionsResult.ok) {
        setError(optionsResult.error);
        return;
      }

      const response = await startRegistration({ optionsJSON: optionsResult.data });
      const result = await completeRecovery(response);
      if (!result.ok) {
        setError(result.error ?? "パスキーの登録に失敗しました");
        return;
      }
      // Full navigation (not router.push) so the new session cookie is
      // picked up by the proxy and every Server Component on the next load.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- cookie 変更を反映させるため意図的に全リロードする
      window.location.href = "/settings";
    } catch (e) {
      setError("パスキーの登録に失敗しました。もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>アカウントの復旧</CardTitle>
        </CardHeader>
        <CardContent>
          {step === "code" ? (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="username">ユーザー名</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="code">リカバリーコード</Label>
                <Input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="XXXX-XXXX"
                />
                {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={submitting || !username || !code}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                確認する
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                確認できました。この端末を新しいパスキーとして登録してください。
              </p>
              {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
              <Button type="button" className="w-full" disabled={submitting} onClick={handleRegisterNewPasskey}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                新しいパスキーを登録
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
