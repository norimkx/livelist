"use client";

import * as React from "react";
import type { Event } from "@prisma/client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RecapEventList } from "@/components/recap/recap-event-list";
import { RecapExportDialog } from "@/components/recap/recap-export-dialog";
import { toJstMidnightUtc } from "@/lib/format";
import {
  buildMonthlyCounts,
  buildTopVenues,
  getDefaultRecapRange,
  monthEndExclusiveUtc,
  monthStartUtc,
  type RecapRange,
  type YearMonth,
} from "@/lib/recap";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function compareYearMonth(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function RecapPageClient({ purchasedEvents }: { purchasedEvents: Event[] }) {
  const [range, setRange] = React.useState<RecapRange>(() => getDefaultRecapRange());

  const years = React.useMemo(() => {
    const currentYear = toJstMidnightUtc(new Date()).getUTCFullYear();
    const set = new Set(purchasedEvents.map((e) => new Date(e.eventDate).getUTCFullYear()));
    set.add(currentYear);
    return Array.from(set).sort((a, b) => a - b);
  }, [purchasedEvents]);

  function updateFrom(from: YearMonth) {
    setRange((r) => ({ from, to: compareYearMonth(from, r.to) > 0 ? from : r.to }));
  }

  function updateTo(to: YearMonth) {
    setRange((r) => ({ from: compareYearMonth(to, r.from) < 0 ? to : r.from, to }));
  }

  const filteredEvents = React.useMemo(() => {
    const start = monthStartUtc(range.from);
    const endExclusive = monthEndExclusiveUtc(range.to);
    return purchasedEvents
      .filter((e) => e.eventDate >= start && e.eventDate < endExclusive)
      .sort((a, b) => {
        const diff = new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
        if (diff !== 0) return diff;
        if (a.startTime === b.startTime) return 0;
        if (a.startTime === null) return 1;
        if (b.startTime === null) return -1;
        return a.startTime < b.startTime ? -1 : 1;
      });
  }, [purchasedEvents, range]);

  const monthlyCounts = React.useMemo(
    () => buildMonthlyCounts(purchasedEvents, range),
    [purchasedEvents, range]
  );

  const topVenues = React.useMemo(() => buildTopVenues(filteredEvents), [filteredEvents]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Select
            value={String(range.from.year)}
            onValueChange={(v) => updateFrom({ year: Number(v), month: range.from.month })}
          >
            <SelectTrigger className="w-fit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}年
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={String(range.from.month)}
            onValueChange={(v) => updateFrom({ year: range.from.year, month: Number(v) })}
          >
            <SelectTrigger className="w-fit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {m}月
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span className="text-sm text-muted-foreground">〜</span>

        <div className="flex items-center gap-2">
          <Select
            value={String(range.to.year)}
            onValueChange={(v) => updateTo({ year: Number(v), month: range.to.month })}
          >
            <SelectTrigger className="w-fit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}年
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={String(range.to.month)}
            onValueChange={(v) => updateTo({ year: range.to.year, month: Number(v) })}
          >
            <SelectTrigger className="w-fit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {m}月
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto">
          <RecapExportDialog
            range={range}
            totalCount={filteredEvents.length}
            monthlyCounts={monthlyCounts}
            topVenues={topVenues}
            events={filteredEvents}
          />
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-sm font-semibold text-foreground">月別件数</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  {monthlyCounts.map(({ month }) => (
                    <th key={month} className="whitespace-nowrap px-2 py-1.5 text-center font-normal">
                      {month}
                    </th>
                  ))}
                  <th className="whitespace-nowrap border-l px-2 py-1.5 text-center font-normal">合計</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  {monthlyCounts.map(({ month, count }) => (
                    <td key={month} className="whitespace-nowrap px-2 py-1.5 text-center tabular-nums">
                      {count}
                    </td>
                  ))}
                  <td className="whitespace-nowrap border-l px-2 py-1.5 text-center font-semibold tabular-nums">
                    {filteredEvents.length}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {topVenues.length > 0 && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-foreground">会場別 TOP5</CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {topVenues.map((v, i) => (
                  <tr key={v.venue}>
                    <td className="py-1.5 pr-2 text-muted-foreground">{i + 1}</td>
                    <td className="truncate py-1.5">{v.venue}</td>
                    <td className="py-1.5 pl-2 text-right tabular-nums">{v.count}件</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {filteredEvents.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
          該当する記録がありません
        </div>
      ) : (
        <RecapEventList events={filteredEvents} />
      )}
    </div>
  );
}
