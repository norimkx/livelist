import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  CalendarCheck,
  CalendarClock,
  CalendarHeart,
  CalendarSync,
  HandCoins,
  KeyRound,
  LayoutDashboard,
  ListMusic,
  MapPin,
  PartyPopper,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { MonthlyBarChart } from "@/components/dashboard/monthly-bar-chart";
import { SAMPLE_EVENTS, SAMPLE_KPIS, SAMPLE_MONTHLY_COUNTS } from "@/components/about/sample-data";
import { SampleEventForm } from "@/components/about/sample-event-form";
import { SampleRecapImages } from "@/components/about/sample-recap-images";
import {
  EVENT_STATUS_BADGE_CLASS,
  EVENT_STATUS_LABELS,
  TICKET_STATUS_BADGE_CLASS,
  TICKET_STATUS_LABELS,
} from "@/lib/constants";
import { formatEventMonthDay } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "LiveList について | ライブ・イベント参加記録",
  description:
    "LiveList はライブ・イベントの参加記録をまとめて管理できるアプリです。チケットの状況、同行者との精算、カレンダー連携までこれ一つで。",
};

// Reads the session cookie to switch the call-to-action for signed-in users.
export const dynamic = "force-dynamic";

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: ListMusic,
    title: "ライブ記録",
    description: "開催日・会場・開場/開演時間・チケット状況を記録。リスト・カード・カレンダーの3つの表示で、検索や絞り込みもできます。",
  },
  {
    icon: LayoutDashboard,
    title: "ダッシュボード",
    description: "総参加数や今年の参加数、これからの予定、チケット未購入のイベントをひと目で確認できます。",
  },
  {
    icon: HandCoins,
    title: "精算管理",
    description: "同行者の分までまとめてチケットを取ったときも、誰にいくら精算してもらうかを記録しておけます。",
  },
  {
    icon: CalendarSync,
    title: "カレンダー連携",
    description: "専用の ics URL を登録すると、iPhone や Google カレンダーにライブの予定が自動で表示されます。",
  },
  {
    icon: KeyRound,
    title: "パスキーでログイン",
    description: "パスワードは不要。指紋や顔認証でログインできます。機種変更のときはリカバリーコードで復旧できます。",
  },
  {
    icon: Bot,
    title: "AI アシスタント連携",
    description: "API トークンを発行すると、AI アシスタントからライブ記録の確認や登録ができます (API / MCP 対応)。",
  },
];

const STEPS: { title: string; description: string }[] = [
  { title: "アカウントを登録", description: "ユーザー名を決めて、お使いの端末でパスキーを登録します。" },
  { title: "ライブを記録", description: "行った・行く予定のライブを登録。チケットの状況もあわせて管理します。" },
  { title: "カレンダーと連携", description: "設定画面の ics URL をカレンダーアプリに登録すれば、予定が自動で反映されます。" },
];

export default async function AboutPage() {
  const user = await getCurrentUser();

  return (
    <div className="space-y-16 py-4 sm:py-8">
      <section className="space-y-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <CalendarHeart className="h-7 w-7" />
        </div>
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            ライブの記録を、
            <br className="sm:hidden" />
            まとめてかんたんに。
          </h1>
          <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
            LiveList は、ライブ・イベントの参加記録を管理するアプリです。チケットの申込状況から同行者との精算、カレンダー連携まで、ライブにまつわる「あれどうだったっけ?」をひとつにまとめます。
          </p>
        </div>
        <CallToAction signedIn={user !== null} />
      </section>

      <section className="space-y-4">
        <SectionHeading title="こんな画面で使えます" description="※ このページの画面はすべてサンプルデータです" />
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="総件数"
            value={SAMPLE_KPIS.totalCount}
            unit="件"
            icon={PartyPopper}
            note={`(うち実績${SAMPLE_KPIS.pastPurchasedCount}件)`}
          />
          <KpiCard
            label="今年の参加数"
            value={SAMPLE_KPIS.yearCount}
            unit="件"
            icon={CalendarCheck}
            note={`(うち予定${SAMPLE_KPIS.yearUpcomingCount}件)`}
          />
          <KpiCard
            label="予定数"
            value={SAMPLE_KPIS.upcomingCount}
            unit="件"
            icon={CalendarClock}
            note={`(うち購入済み${SAMPLE_KPIS.upcomingPurchasedCount}件)`}
          />
        </div>
        {/* min-w-0: grid items default to min-width:auto, so the truncated
            event titles and the chart would otherwise widen the column. */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-base">これからの予定</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {SAMPLE_EVENTS.map((event) => (
                  <li key={event.title} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-muted-foreground tabular-nums">{formatEventMonthDay(event)}</p>
                      <p className="truncate text-sm font-medium">{event.title}</p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{event.venue}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {event.eventStatus && (
                        <Badge
                          variant="outline"
                          className={cn("whitespace-nowrap", EVENT_STATUS_BADGE_CLASS[event.eventStatus])}
                        >
                          {EVENT_STATUS_LABELS[event.eventStatus]}
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className={cn("whitespace-nowrap", TICKET_STATUS_BADGE_CLASS[event.ticketStatus])}
                      >
                        {TICKET_STATUS_LABELS[event.ticketStatus]}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-base">月別の参加数</CardTitle>
            </CardHeader>
            <CardContent>
              <MonthlyBarChart data={SAMPLE_MONTHLY_COUNTS} />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading
          title="ライブの登録・編集"
          description="開催日や時間、会場、チケットの状況を入力するだけ。金額と枚数を入れれば、同行者との割り勘も自動で計算します。"
        />
        <div className="mx-auto max-w-2xl">
          <SampleEventForm />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading
          title="サマリーを画像にして X にポスト"
          description="期間を選ぶと、参加数・月別の件数・よく行く会場と参加したライブの一覧を画像にできます。縦長の画像なので、そのまま X にポストできます (最大20枚)。"
        />
        <div className="mx-auto max-w-2xl">
          <SampleRecapImages />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading title="できること" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Card key={title}>
              <CardHeader className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading title="はじめ方" />
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ title, description }, i) => (
            <li key={title}>
              <Card className="h-full">
                <CardHeader className="space-y-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {i + 1}
                  </div>
                  <CardTitle className="text-base">{title}</CardTitle>
                  <CardDescription>{description}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
        <div className="pt-4">
          <CallToAction signedIn={user !== null} />
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-1 text-center">
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {description && <p className="mx-auto max-w-xl text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

function CallToAction({ signedIn }: { signedIn: boolean }) {
  if (signedIn) {
    return (
      <div className="flex justify-center">
        <Button asChild>
          <Link href="/">
            <LayoutDashboard className="h-4 w-4" />
            ダッシュボードへ
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Button asChild>
        <Link href="/register">新規登録</Link>
      </Button>
      <Button variant="outline" asChild>
        <Link href="/login">ログイン</Link>
      </Button>
    </div>
  );
}
