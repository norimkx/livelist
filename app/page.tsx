import { Ticket, PartyPopper, CalendarCheck, MapPinned, CalendarClock } from "lucide-react";

import { getDashboardStats } from "@/app/actions/stats";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { MonthlyBarChart } from "@/components/dashboard/monthly-bar-chart";
import { TopVenuesChart } from "@/components/dashboard/top-venues-chart";
import { IcsSubscribeCard } from "@/components/dashboard/ics-subscribe-card";
import { UpcomingEventsCard } from "@/components/dashboard/upcoming-events-card";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const stats = await getDashboardStats();
  const currentYear = stats.currentYear;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">ダッシュボード</h1>
        <p className="text-sm text-muted-foreground">これまでの参加記録のサマリーです</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="総件数"
          value={stats.totalCount}
          unit="件"
          icon={PartyPopper}
          href="/events?view=list"
          note={`(うち実績${stats.pastPurchasedCount}件)`}
        />
        <KpiCard
          label={`${currentYear}年の参加数`}
          value={stats.yearCount}
          unit="件"
          icon={CalendarCheck}
          href={`/events?year=${currentYear}&status=PURCHASED&view=list&sort=asc`}
          note={`(うち予定${stats.yearUpcomingCount}件)`}
        />
        <KpiCard
          label="予定数"
          value={stats.upcomingCount}
          unit="件"
          icon={CalendarClock}
          href="/events?period=upcoming&view=list&sort=asc"
          note={`(うち購入済み${stats.upcomingPurchasedCount}件)`}
        />
        <KpiCard
          label="未購入・申込中"
          value={stats.pendingTicketCount}
          unit="件"
          icon={Ticket}
          href="/events?status=PENDING&view=list&sort=asc"
        />
        <KpiCard label="訪問ユニーク会場数" value={stats.uniqueVenueCount} unit="会場" icon={MapPinned} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:grid-rows-2">
        <Card className="min-w-0 lg:col-span-2 lg:row-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-foreground">
              月別参加回数 ({currentYear}年)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyBarChart data={stats.monthlyCounts} />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-foreground">会場別 TOP5</CardTitle>
          </CardHeader>
          <CardContent>
            <TopVenuesChart data={stats.topVenues} />
          </CardContent>
        </Card>

        <UpcomingEventsCard events={stats.upcomingEvents} />
      </div>

      <IcsSubscribeCard />
    </div>
  );
}
