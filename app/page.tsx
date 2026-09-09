import { Ticket, PartyPopper, CalendarCheck, MapPinned, CalendarClock, JapaneseYen } from "lucide-react";

import { getDashboardStats } from "@/app/actions/stats";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { MonthlyStatusChartCard } from "@/components/dashboard/monthly-status-chart-card";
import { IcsSubscribeCard } from "@/components/dashboard/ics-subscribe-card";
import { UpcomingEventsCard } from "@/components/dashboard/upcoming-events-card";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const userId = await requireUserId();
  const [stats, user] = await Promise.all([
    getDashboardStats(),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { calendarFeedToken: true } }),
  ]);
  const currentYear = stats.currentYear;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">ダッシュボード</h1>
        <p className="text-sm text-muted-foreground">これまでの参加記録のサマリーです</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="総件数"
          value={stats.totalCount}
          unit="件"
          icon={PartyPopper}
          href="/events"
          note={`(うち実績${stats.pastPurchasedCount}件)`}
          tips="チケット状況・開催日を問わず、登録されている全イベントの件数です。内訳の「実績」は、チケット状況が「購入済み」かつ開催日が本日 (JST) より前で、かつ開催状況が設定されていない (延期・中止・不参加のいずれでもない) イベント件数です。"
        />
        <KpiCard
          label={`${currentYear}年の参加数`}
          value={stats.yearCount}
          unit="件"
          icon={CalendarCheck}
          href={`/events?year=${currentYear}&status=PURCHASED&eventStatus=NONE&sort=asc`}
          note={`(うち予定${stats.yearUpcomingCount}件)`}
          tips={`チケット状況が「購入済み」で、開催日が${currentYear}年 (1/1〜12/31, JST) に含まれ、かつ開催状況が設定されていない (延期・中止・不参加のいずれでもない) イベント件数です。内訳の「予定」は、そのうち開催日が本日 (JST) 以降で、開催状況が「延期」「中止」のいずれでもないイベント件数です (「不参加」が設定されたイベントは含みます)。`}
        />
        <KpiCard
          label="予定数"
          value={stats.upcomingCount}
          unit="件"
          icon={CalendarClock}
          href="/events?period=upcoming&eventStatus=NOT_CANCELLED&sort=asc"
          note={`(うち購入済み${stats.upcomingPurchasedCount}件)`}
          tips="開催日が本日 (JST) 以降で、開催状況が「延期」「中止」のいずれでもないイベント件数です (チケット状況は問いません。「不参加」が設定されたイベントは含みます)。内訳の「購入済み」は、そのうちチケット状況が「購入済み」のイベント件数です。"
        />
        <KpiCard
          label="未購入・申込中"
          value={stats.pendingTicketCount}
          unit="件"
          icon={Ticket}
          href="/events?status=PENDING&eventStatus=NONE&sort=asc"
          tips="チケット状況が「未購入」または「申込中」で、開催状況が設定されていない (延期・中止・不参加のいずれでもない) イベント件数です。開催日は問わず、過去のイベントも含みます。"
        />
        <KpiCard
          label="訪問ユニーク会場数"
          value={stats.uniqueVenueCount}
          unit="会場"
          icon={MapPinned}
          tips="登録されている全イベントの会場名 (重複除く) のユニーク数です。チケット状況・開催日は問いません。"
        />
        <KpiCard
          label="未精算合計金額"
          value={stats.unsettledAmount}
          unit="円"
          icon={JapaneseYen}
          href="/settlements"
          tips="チケット状況が「購入済み」のイベントについて、連番者ごとのチケット代のうち、まだ精算済みにチェックされていない分を合計した金額です。"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <MonthlyStatusChartCard dataByYear={stats.monthlyStatusCountsByYear} initialYear={currentYear} />

        <UpcomingEventsCard events={stats.upcomingEvents} />
      </div>

      <IcsSubscribeCard calendarFeedToken={user.calendarFeedToken} />
    </div>
  );
}
