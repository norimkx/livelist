"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import type { UserRole } from "@prisma/client";
import { Check, Copy, KeyRound, Loader2, Pencil, RefreshCw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import { ApiTokensCard, type ApiTokenItem } from "@/components/settings/api-tokens-card";
import {
  deleteOwnAccount,
  deletePasskey,
  getAddPasskeyOptions,
  regenerateCalendarFeedToken,
  regenerateRecoveryCodes,
  renamePasskey,
  verifyAddPasskey,
} from "@/app/actions/passkeys";

type PasskeyItem = {
  id: string;
  deviceLabel: string | null;
  createdAt: string;
  lastUsedAt: string | null;
};

type Props = {
  username: string;
  role: UserRole;
  passkeys: PasskeyItem[];
  recoveryCodeCount: number;
  calendarFeedUrl: string;
  apiTokens: ApiTokenItem[];
  origin: string;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

export function SettingsPageClient({
  username,
  role,
  passkeys,
  recoveryCodeCount,
  calendarFeedUrl,
  apiTokens,
  origin,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [addingPasskey, setAddingPasskey] = React.useState(false);
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [busyPasskeyId, setBusyPasskeyId] = React.useState<string | null>(null);

  const [feedUrl, setFeedUrl] = React.useState(calendarFeedUrl);
  const [regeneratingFeed, setRegeneratingFeed] = React.useState(false);
  const [copiedFeed, setCopiedFeed] = React.useState(false);

  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(null);
  const [regeneratingCodes, setRegeneratingCodes] = React.useState(false);

  const [deleteConfirmValue, setDeleteConfirmValue] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function handleAddPasskey() {
    setAddingPasskey(true);
    try {
      const optionsResult = await getAddPasskeyOptions();
      if (!optionsResult.ok) {
        toast(optionsResult.error, "error");
        return;
      }
      const response = await startRegistration({ optionsJSON: optionsResult.data });
      const result = await verifyAddPasskey(response);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast("パスキーを追加しました");
      router.refresh();
    } catch {
      toast("パスキーの追加に失敗しました", "error");
    } finally {
      setAddingPasskey(false);
    }
  }

  function startRename(passkey: PasskeyItem) {
    setRenamingId(passkey.id);
    setRenameValue(passkey.deviceLabel ?? "");
  }

  async function handleRenameSubmit(id: string) {
    setBusyPasskeyId(id);
    try {
      const result = await renamePasskey(id, renameValue);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setRenamingId(null);
      router.refresh();
    } finally {
      setBusyPasskeyId(null);
    }
  }

  async function handleDeletePasskey(id: string) {
    setBusyPasskeyId(id);
    try {
      const result = await deletePasskey(id);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast("パスキーを削除しました");
      router.refresh();
    } finally {
      setBusyPasskeyId(null);
    }
  }

  async function handleRegenerateFeedToken() {
    setRegeneratingFeed(true);
    try {
      const result = await regenerateCalendarFeedToken();
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      const origin = new URL(feedUrl).origin;
      setFeedUrl(`${origin}/api/calendar/${result.data.calendarFeedToken}.ics`);
      toast("配信URLを再発行しました");
    } finally {
      setRegeneratingFeed(false);
    }
  }

  async function handleCopyFeedUrl() {
    await navigator.clipboard.writeText(feedUrl);
    setCopiedFeed(true);
    setTimeout(() => setCopiedFeed(false), 2000);
  }

  async function handleRegenerateRecoveryCodes() {
    setRegeneratingCodes(true);
    try {
      const result = await regenerateRecoveryCodes();
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setRecoveryCodes(result.data.recoveryCodes);
    } finally {
      setRegeneratingCodes(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteOwnAccount(deleteConfirmValue);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      // Full navigation (not router.push) so the cleared session cookie is
      // picked up by the proxy and every Server Component on the next load.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- cookie 変更を反映させるため意図的に全リロードする
      window.location.href = "/login";
    } finally {
      setDeleting(false);
    }
  }

  function handleDeleteDialogOpenChange(open: boolean) {
    if (!open) {
      setDeleteConfirmValue("");
      setDeleteError(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">設定</h1>

      <Card>
        <CardHeader>
          <CardTitle>パスキー</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2">
            {passkeys.map((passkey) => (
              <li
                key={passkey.id}
                className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"
              >
                {renamingId === passkey.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <Input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      placeholder="端末の名前"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      onClick={() => handleRenameSubmit(passkey.id)}
                      disabled={busyPasskeyId === passkey.id}
                    >
                      保存
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRenamingId(null)}>
                      キャンセル
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{passkey.deviceLabel || "名前未設定の端末"}</p>
                      <p className="text-xs text-muted-foreground">
                        登録日: {formatDate(passkey.createdAt)}
                        {passkey.lastUsedAt && ` / 最終利用: ${formatDate(passkey.lastUsedAt)}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => startRename(passkey)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={passkeys.length <= 1 || busyPasskeyId === passkey.id}
                        onClick={() => handleDeletePasskey(passkey.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          <Button variant="outline" className="w-full" disabled={addingPasskey} onClick={handleAddPasskey}>
            {addingPasskey ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            別の端末のパスキーを追加
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>カレンダー配信 (ics)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="break-all rounded-md border bg-muted/40 p-3 font-mono text-xs">{feedUrl}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleCopyFeedUrl}>
              {copiedFeed ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              コピー
            </Button>
            <Button variant="outline" size="sm" disabled={regeneratingFeed} onClick={handleRegenerateFeedToken}>
              {regeneratingFeed ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              再発行
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            再発行すると以前のURLは使えなくなり、カレンダーアプリ側で購読し直す必要があります。
          </p>
        </CardContent>
      </Card>

      <ApiTokensCard tokens={apiTokens} origin={origin} />

      <Card>
        <CardHeader>
          <CardTitle>リカバリーコード</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {recoveryCodes ? (
            <>
              <p className="text-sm text-muted-foreground">
                新しいリカバリーコードです。
                <strong className="text-foreground">この画面を閉じると二度と表示されません。</strong>
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-4 font-mono text-sm">
                {recoveryCodes.map((code) => (
                  <div key={code}>{code}</div>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={() => setRecoveryCodes(null)}>
                閉じる
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">残り {recoveryCodeCount} 個の未使用コードがあります。</p>
              <Button
                variant="outline"
                size="sm"
                disabled={regeneratingCodes}
                onClick={handleRegenerateRecoveryCodes}
              >
                {regeneratingCodes ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                リカバリーコードを再発行
              </Button>
              <p className="text-xs text-muted-foreground">再発行すると古いコードはすべて使えなくなります。</p>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">危険操作</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {role === "ADMIN" ? (
            <p className="text-sm text-muted-foreground">
              Adminは自分自身のアカウントを削除できません。招待リンクの発行者がいなくなってしまうためです。
            </p>
          ) : (
            <Dialog onOpenChange={handleDeleteDialogOpenChange}>
              <DialogTrigger asChild>
                <Button variant="destructive">アカウントを削除</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>アカウントを削除しますか?</DialogTitle>
                  <DialogDescription>
                    この操作は取り消せません。あなたのイベント記録・パスキー・リカバリーコードがすべて削除されます。
                    確認のためユーザー名「{username}」を入力してください。
                  </DialogDescription>
                </DialogHeader>
                <Input
                  value={deleteConfirmValue}
                  onChange={(e) => setDeleteConfirmValue(e.target.value)}
                  placeholder={username}
                />
                {deleteError && <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>}
                <DialogFooter>
                  <Button
                    variant="destructive"
                    disabled={deleteConfirmValue !== username || deleting}
                    onClick={handleDeleteAccount}
                  >
                    {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                    削除する
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
