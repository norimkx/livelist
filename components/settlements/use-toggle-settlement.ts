"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { toggleCompanionReimbursed } from "@/app/actions/settlements";
import { useToast } from "@/components/ui/toast-provider";

export function useToggleSettlement() {
  const router = useRouter();
  const { toast } = useToast();
  const [pendingKey, setPendingKey] = React.useState<string | null>(null);

  async function handleToggle(eventId: string, companionId: string, reimbursed: boolean) {
    const key = `${eventId}-${companionId}`;
    setPendingKey(key);
    const result = await toggleCompanionReimbursed(eventId, companionId, reimbursed);
    setPendingKey(null);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    router.refresh();
  }

  return { pendingKey, handleToggle };
}
