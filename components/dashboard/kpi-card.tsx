import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type KpiCardProps = {
  label: string;
  value: number;
  unit?: string;
  icon: LucideIcon;
  className?: string;
  href?: string;
  note?: string;
};

export function KpiCard({ label, value, unit, icon: Icon, className, href, note }: KpiCardProps) {
  const card = (
    <Card className={cn(href && "transition-colors hover:bg-accent/50", className)}>
      <CardContent className="flex items-center gap-4 p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className={cn("text-2xl font-semibold tabular-nums")}>
            {value.toLocaleString()}
            {unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>}
            {note && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{note}</span>}
          </p>
        </div>
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="block">
      {card}
    </Link>
  ) : (
    card
  );
}
