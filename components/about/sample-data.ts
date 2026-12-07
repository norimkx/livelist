import type { EventStatus, TicketStatus } from "@prisma/client";

import type { Companion } from "@/lib/format";
import type { LinkItem } from "@/lib/links";
import { emptyMonthlyStatusCounts, type MonthlyStatusCounts } from "@/lib/monthly-status";
import { buildMonthlyCounts, buildTopVenues, type RecapRange } from "@/lib/recap";

// Made-up data for the mock screens on the public introduction page
// (app/about/page.tsx). Not tied to any user or to the database. Dates follow
// the app-wide invariant: UTC midnight standing for the JST calendar day.

const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

export type SampleEvent = {
  id: string;
  eventDate: Date;
  title: string;
  venue: string;
  ticketStatus: TicketStatus;
  eventStatus?: EventStatus;
};

export const SAMPLE_EVENTS: SampleEvent[] = [
  { id: "u1", eventDate: day(2027, 3, 13), title: "サンプルバンド 全国ツアー 東京公演", venue: "サンプルホール", ticketStatus: "PURCHASED" },
  { id: "u2", eventDate: day(2027, 4, 4), title: "春のロックフェス 2日目", venue: "海浜スタジアム", ticketStatus: "APPLIED" },
  { id: "u3", eventDate: day(2027, 4, 24), title: "アコースティックナイト vol.3", venue: "ライブハウス・ミナト", ticketStatus: "NOT_PURCHASED" },
  { id: "u4", eventDate: day(2027, 5, 9), title: "ワンマンライブ「はじまりの日」", venue: "シティアリーナ", ticketStatus: "PURCHASED", eventStatus: "POSTPONED" },
];

/** The event shown filled in on the mock edit form. */
export const SAMPLE_FORM_EVENT = {
  title: SAMPLE_EVENTS[0].title,
  eventDate: SAMPLE_EVENTS[0].eventDate,
  openTime: "17:00",
  startTime: "18:00",
  endTime: "21:00",
  venue: SAMPLE_EVENTS[0].venue,
  ticketStatus: "PURCHASED" as TicketStatus,
  totalAmount: 19800,
  ticketCount: 2,
  memo: "友人と2連番。グッズ列は開場2時間前から。",
  companions: [{ id: "c1", name: "ともだちA", reimbursed: true, amountOverride: null }] as Companion[],
  // example.com: reserved for documentation, so the sample never points at a real site.
  links: [
    { id: "l1", url: "https://example.com/tour", label: "HP" },
    { id: "l2", url: "https://example.com/tickets", label: "チケット" },
  ] as LinkItem[],
};

export const SAMPLE_KPIS = {
  totalCount: 128,
  pastPurchasedCount: 102,
  yearCount: 24,
  yearUpcomingCount: 6,
  upcomingCount: 9,
  upcomingPurchasedCount: 5,
};

const PURCHASED_BY_MONTH = [1, 2, 3, 2, 4, 3, 2, 3, 1, 2, 3, 2];
const APPLIED_BY_MONTH = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1];
const LOST_BY_MONTH = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0];

export const SAMPLE_MONTHLY_COUNTS: MonthlyStatusCounts[] = PURCHASED_BY_MONTH.map((purchased, i) => ({
  ...emptyMonthlyStatusCounts(i + 1),
  PURCHASED: purchased,
  APPLIED: APPLIED_BY_MONTH[i],
  LOST: LOST_BY_MONTH[i],
}));

// --- Recap export images (the サマリー page's "画像で保存") ---

export const SAMPLE_RECAP_RANGE: RecapRange = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } };

const RECAP_VENUES = ["サンプルホール", "ライブハウス・ミナト", "シティアリーナ", "海浜スタジアム", "みどり野外音楽堂", "ホール・ソラ"];

// [month, day, title, venue index]
const RECAP_ROWS: [number, number, string, number][] = [
  [1, 11, "ニューイヤー・アコースティック", 1],
  [2, 7, "サンプルバンド ファンクラブ限定ライブ", 0],
  [2, 22, "対バン企画「はるかぜ」", 1],
  [3, 14, "サンプルバンド 全国ツアー 東京公演", 0],
  [4, 26, "春のロックフェス 1日目", 3],
  [5, 3, "春のロックフェス 2日目", 3],
  [5, 30, "アコースティックナイト vol.2", 1],
  [6, 20, "ワンマンライブ「つづきの日」", 2],
  [7, 19, "夏の野外ライブ", 4],
  [8, 15, "サマーフェス 2026", 3],
  [9, 12, "サンプルバンド 全国ツアー 追加公演", 0],
  [10, 10, "秋のホールツアー 初日", 5],
  [11, 21, "ライブハウス・ミナト 10周年記念公演", 1],
  [12, 26, "年末カウントダウン前夜祭", 2],
];

export const SAMPLE_RECAP_EVENTS = RECAP_ROWS.map(([m, d, title, venue], i) => ({
  id: `r${i}`,
  eventDate: day(2026, m, d),
  title,
  venue: RECAP_VENUES[venue],
}));

export const SAMPLE_RECAP_MONTHLY_COUNTS = buildMonthlyCounts(SAMPLE_RECAP_EVENTS, SAMPLE_RECAP_RANGE);
export const SAMPLE_RECAP_TOP_VENUES = buildTopVenues(SAMPLE_RECAP_EVENTS);
