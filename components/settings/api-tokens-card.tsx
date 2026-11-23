"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bot, Check, Copy, Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast-provider";
import { createApiToken, revokeApiToken } from "@/app/actions/api-tokens";
import { API_TOKEN_NAME_MAX_LENGTH, MAX_API_TOKENS_PER_USER } from "@/lib/constants";

export type ApiTokenItem = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type Props = {
  tokens: ApiTokenItem[];
  /** Deploy origin (WEBAUTHN_ORIGIN), used to show the endpoint URLs. */
  origin: string;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

function CopyButton({ text, label = "コピー" }: { text: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);
  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button variant="outline" size="sm" onClick={handleCopy}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {label}
    </Button>
  );
}

export function ApiTokensCard({ tokens, origin }: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [newToken, setNewToken] = React.useState<string | null>(null);
  const [revokingId, setRevokingId] = React.useState<string | null>(null);

  const mcpUrl = `${origin}/api/mcp`;
  const restBaseUrl = `${origin}/api/v1`;
  const claudeCodeCommand = newToken
    ? `claude mcp add --transport http livelist ${mcpUrl} --header "Authorization: Bearer ${newToken}"`
    : "";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const result = await createApiToken(name);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setNewToken(result.data.token);
      setName("");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id);
    try {
      const result = await revokeApiToken(id);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast("APIトークンを削除しました");
      router.refresh();
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI連携 (APIトークン)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          AIアシスタントやスクリプトからイベントの一覧取得・登録・編集ができます (削除は画面からのみ)。
          トークンを知っている人は誰でもあなたのイベントを操作できるので、他人に共有しないでください。
        </p>

        {newToken && (
          <div className="space-y-3 rounded-md border border-amber-500/50 bg-amber-50 p-3 dark:bg-amber-500/10">
            <p className="text-sm">
              新しいAPIトークンです。
              <strong>この画面を閉じると二度と表示されません。</strong>
            </p>
            <p className="break-all rounded-md border bg-background p-2 font-mono text-xs">{newToken}</p>
            <div className="flex gap-2">
              <CopyButton text={newToken} />
              <Button variant="ghost" size="sm" onClick={() => setNewToken(null)}>
                閉じる
              </Button>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Claude Code に MCP サーバーとして追加する場合:</p>
              <p className="break-all rounded-md border bg-background p-2 font-mono text-xs">{claudeCodeCommand}</p>
              <CopyButton text={claudeCodeCommand} label="コマンドをコピー" />
            </div>
          </div>
        )}

        {tokens.length > 0 && (
          <ul className="space-y-2">
            {tokens.map((token) => (
              <li key={token.id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{token.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{token.prefix}…</span> / 発行日: {formatDate(token.createdAt)}
                    {token.lastUsedAt ? ` / 最終利用: ${formatDate(token.lastUsedAt)}` : " / 未使用"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`${token.name} を削除`}
                  disabled={revokingId === token.id}
                  onClick={() => handleRevoke(token.id)}
                >
                  {revokingId === token.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleCreate} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="用途 (例: Claude Code)"
            maxLength={API_TOKEN_NAME_MAX_LENGTH}
          />
          <Button
            type="submit"
            variant="outline"
            className="shrink-0"
            disabled={creating || !name.trim() || tokens.length >= MAX_API_TOKENS_PER_USER}
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            発行
          </Button>
        </form>

        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="flex items-center gap-1">
            <Bot className="h-3.5 w-3.5" />
            接続先
          </p>
          <p className="break-all">
            MCP: <span className="font-mono">{mcpUrl}</span>
          </p>
          <p className="break-all">
            REST: <span className="font-mono">{restBaseUrl}/events</span>
          </p>
          <p>
            どちらも <span className="font-mono">Authorization: Bearer &lt;トークン&gt;</span> ヘッダーで認証します。削除したトークンは即座に使えなくなります。
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
