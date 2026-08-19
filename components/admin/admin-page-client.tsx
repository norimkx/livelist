"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { UserRole, UserStatus } from "@prisma/client";
import { Copy, Lock, Loader2, Trash2, Unlock, UserPlus, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import {
  createInvite,
  deleteUser,
  lockUser,
  revokeInvite,
  setRegistrationOpen,
  unlockUser,
  updateInviteMaxUses,
} from "@/app/actions/admin";

type UserRow = {
  id: string;
  username: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  eventCount: number;
};

type InviteRow = {
  id: string;
  token: string;
  maxUses: number;
  usedCount: number;
  createdAt: string;
  revokedAt: string | null;
  redeemedBy: string[];
};

type Props = {
  currentUserId: string;
  users: UserRow[];
  invites: InviteRow[];
  registrationOpen: boolean;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

function inviteUrl(token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/register?invite=${token}`;
}

export function AdminPageClient({ currentUserId, users, invites, registrationOpen }: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [togglingRegistration, setTogglingRegistration] = React.useState(false);
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<UserRow | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [newInviteMaxUses, setNewInviteMaxUses] = React.useState("1");
  const [creatingInvite, setCreatingInvite] = React.useState(false);
  const [justCreatedUrl, setJustCreatedUrl] = React.useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = React.useState<string | null>(null);
  const [editingMaxUses, setEditingMaxUses] = React.useState<Record<string, string>>({});

  async function handleToggleLock(user: UserRow) {
    setBusyUserId(user.id);
    try {
      const result = user.status === "ACTIVE" ? await lockUser(user.id) : await unlockUser(user.id);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      router.refresh();
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleRegistration() {
    setTogglingRegistration(true);
    try {
      const result = await setRegistrationOpen(!registrationOpen);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      router.refresh();
    } finally {
      setTogglingRegistration(false);
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await deleteUser(deleteTarget.id);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast("ユーザーを削除しました");
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateInvite() {
    setCreatingInvite(true);
    try {
      const result = await createInvite(Number(newInviteMaxUses));
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setJustCreatedUrl(inviteUrl(result.data.token));
      router.refresh();
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleUpdateMaxUses(invite: InviteRow) {
    const value = editingMaxUses[invite.id];
    if (value === undefined) return;
    setBusyInviteId(invite.id);
    try {
      const result = await updateInviteMaxUses(invite.id, Number(value));
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast("上限人数を変更しました");
      setEditingMaxUses((prev) => {
        const next = { ...prev };
        delete next[invite.id];
        return next;
      });
      router.refresh();
    } finally {
      setBusyInviteId(null);
    }
  }

  async function handleRevokeInvite(id: string) {
    setBusyInviteId(id);
    try {
      const result = await revokeInvite(id);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      router.refresh();
    } finally {
      setBusyInviteId(null);
    }
  }

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text);
    toast("コピーしました");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">管理</h1>

      <Card>
        <CardHeader>
          <CardTitle>新規登録</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Badge variant={registrationOpen ? "outline" : "destructive"} className="shrink-0">
                {registrationOpen ? "受付中" : "停止中"}
              </Badge>
              <p className="text-sm text-muted-foreground">
                招待リンクなしでの新規登録を{registrationOpen ? "受け付けています" : "停止しています"}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={togglingRegistration}
              onClick={handleToggleRegistration}
            >
              {togglingRegistration ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : registrationOpen ? (
                <UserX className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {registrationOpen ? "受付を停止" : "受付を再開"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            停止中でも、発行済みの招待リンクからは引き続き登録できます。
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ユーザー</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">ユーザー名</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">ロール</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">ステータス</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">登録日</th>
                  <th className="whitespace-nowrap px-2 py-1.5 text-center font-normal">イベント数</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <tr key={user.id}>
                      <td className="whitespace-nowrap px-2 py-2 font-medium">{user.username}</td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                          {user.role === "ADMIN" ? "Admin" : "Member"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <Badge variant={user.status === "ACTIVE" ? "outline" : "destructive"}>
                          {user.status === "ACTIVE" ? "有効" : "ロック中"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-center tabular-nums">{user.eventCount}</td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSelf || busyUserId === user.id}
                            onClick={() => handleToggleLock(user)}
                            title={user.status === "ACTIVE" ? "ロック" : "ロック解除"}
                          >
                            {user.status === "ACTIVE" ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <Unlock className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(user)}
                            title="削除"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>「{deleteTarget?.username}」を削除しますか?</DialogTitle>
            <DialogDescription>
              この操作は取り消せません。このユーザーのイベント記録・パスキー・リカバリーコードがすべて削除されます。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="destructive" disabled={deleting} onClick={handleDeleteUser}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              削除する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>招待リンク</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground" htmlFor="max-uses">
                招待可能人数
              </label>
              <Input
                id="max-uses"
                type="number"
                min={1}
                className="w-24"
                value={newInviteMaxUses}
                onChange={(e) => setNewInviteMaxUses(e.target.value)}
              />
            </div>
            <Button disabled={creatingInvite} onClick={handleCreateInvite}>
              {creatingInvite && <Loader2 className="h-4 w-4 animate-spin" />}
              招待リンクを発行
            </Button>
          </div>

          {justCreatedUrl && (
            <div className="flex items-center gap-2 rounded-md border bg-muted/40 p-3">
              <p className="flex-1 truncate font-mono text-xs">{justCreatedUrl}</p>
              <Button size="sm" variant="outline" onClick={() => handleCopy(justCreatedUrl)}>
                <Copy className="h-4 w-4" />
                コピー
              </Button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">利用状況</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">上限人数</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">登録者</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">状態</th>
                  <th className="whitespace-nowrap px-2 py-1.5 font-normal">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invites.map((invite) => {
                  const isExhausted = invite.usedCount >= invite.maxUses;
                  const isRevoked = !!invite.revokedAt;
                  return (
                    <tr key={invite.id}>
                      <td className="whitespace-nowrap px-2 py-2 tabular-nums">
                        {invite.usedCount}/{invite.maxUses}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={invite.usedCount}
                            className="w-16"
                            value={editingMaxUses[invite.id] ?? String(invite.maxUses)}
                            onChange={(e) =>
                              setEditingMaxUses((prev) => ({ ...prev, [invite.id]: e.target.value }))
                            }
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              busyInviteId === invite.id ||
                              editingMaxUses[invite.id] === undefined ||
                              Number(editingMaxUses[invite.id]) === invite.maxUses
                            }
                            onClick={() => handleUpdateMaxUses(invite)}
                          >
                            変更
                          </Button>
                        </div>
                      </td>
                      <td className="max-w-[200px] truncate px-2 py-2 text-muted-foreground">
                        {invite.redeemedBy.length > 0 ? invite.redeemedBy.join(", ") : "-"}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        {isRevoked ? (
                          <Badge variant="destructive">失効済み</Badge>
                        ) : isExhausted ? (
                          <Badge variant="secondary">使い切り</Badge>
                        ) : (
                          <Badge variant="outline">利用可能</Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => handleCopy(inviteUrl(invite.token))}>
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isRevoked || busyInviteId === invite.id}
                            onClick={() => handleRevokeInvite(invite.id)}
                          >
                            失効
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
