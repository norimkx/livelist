import Link from "next/link";
import { Info, type LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type KpiCardProps = {
  label: string;
  value: number;
  unit?: string;
  icon: LucideIcon;
  className?: string;
  href?: string;
  note?: string;
  tips?: string;
};

export function KpiCard({ label, value, unit, icon: Icon, className, href, note, tips }: KpiCardProps) {
  const body = (
    <div className="flex items-center gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">
          {value.toLocaleString()}
          {unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>}
          {note && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{note}</span>}
        </p>
      </div>
    </div>
  );

  return (
    <Card className={cn(href && "transition-colors hover:bg-accent/50", className)}>
      <CardContent className="flex items-center justify-between gap-2 p-5">
        {href ? (
          <Link href={href} className="min-w-0 flex-1">
            {body}
          </Link>
        ) : (
          <div className="min-w-0 flex-1">{body}</div>
        )}
        {tips && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="集計条件を表示"
                className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Info className="h-4 w-4" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="text-sm leading-relaxed">
              {tips}
            </PopoverContent>
          </Popover>
        )}
      </CardContent>
    </Card>
  );
}
