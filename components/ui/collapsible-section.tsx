"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

type CollapsibleSectionProps = {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
};

export function CollapsibleSection({ title, open, onOpenChange, children }: CollapsibleSectionProps) {
  return (
    <div className="overflow-hidden rounded-md border border-input">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
      >
        {title}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="space-y-4 border-t border-input px-3 py-3">{children}</div>}
    </div>
  );
}
