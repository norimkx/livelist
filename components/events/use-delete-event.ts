"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Event } from "@prisma/client";

import { deleteEvent } from "@/app/actions/events";
import { useToast } from "@/components/ui/toast-provider";

export function useDeleteEvent() {
  const router = useRouter();
  const { toast } = useToast();
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function handleDelete(event: Event) {
    if (!confirm(`「${event.title}」を削除しますか？`)) return;
    setDeletingId(event.id);
    const result = await deleteEvent(event.id);
    setDeletingId(null);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast("ライブ記録を削除しました", "success");
    router.refresh();
  }

  return { deletingId, handleDelete };
}
