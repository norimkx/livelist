"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthlyBarChart } from "@/components/dashboard/monthly-bar-chart";
import type { YearlyMonthlyStatusCounts } from "@/app/actions/stats";
import { emptyMonthlyStatusCounts } from "@/lib/monthly-status";

export function MonthlyStatusChartCard({
  dataByYear,
  initialYear,
}: {
  dataByYear: YearlyMonthlyStatusCounts[];
  initialYear: number;
}) {
  const [year, setYear] = React.useState(initialYear);

  const data = React.useMemo(
    () =>
      dataByYear.find((y) => y.year === year)?.data ??
      Array.from({ length: 12 }, (_, i) => emptyMonthlyStatusCounts(i + 1)),
    [dataByYear, year]
  );

  return (
    <Card className="min-w-0 lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-semibold text-foreground">月別件数 ({year}年)</CardTitle>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setYear(initialYear)}>
            今年
          </Button>
          <Button variant="outline" size="sm" onClick={() => setYear((y) => y + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <MonthlyBarChart data={data} />
      </CardContent>
    </Card>
  );
}
