import type { Event } from "@prisma/client";

import { formatEventMonthDay } from "@/lib/format";
import {
  EXPORT_CHIPS_PER_ROW,
  EXPORT_CHIPS_TOP_MARGIN,
  EXPORT_CHIP_ROW_HEIGHT,
  EXPORT_LIST_HEADER_HEIGHT,
  EXPORT_PAGE_PADDING,
  EXPORT_PAGE_WIDTH,
  EXPORT_ROW_HEIGHT,
  EXPORT_VENUE_LIST_TOP_MARGIN,
  EXPORT_VENUE_ROW_HEIGHT,
  EXPORT_VENUE_SECTION_TOP_MARGIN,
  summaryPageHeight,
  type RecapRange,
} from "@/lib/recap";

// Export templates are captured off-screen by html-to-image and must look
// the same regardless of the viewer's OS light/dark setting, so every color
// here is a hardcoded literal — never a semantic token like bg-background or
// the shared Card component, both of which resolve differently depending on
// prefers-color-scheme (see app/globals.css). No responsive (`sm:`/`md:`)
// classes either: this DOM is always captured at a fixed 1080px width,
// independent of the real viewport it's rendered off-screen in.

const INK = "#18181b";
const MUTED = "#71717a";
const BORDER = "#e4e4e7";
const BRAND = "#6d28d9";
const BRAND_BG = "#f5f3ff";
const CHIP_GAP = 16;

function periodLabel(range: RecapRange): string {
  return `${range.from.year}年${range.from.month}月 〜 ${range.to.year}年${range.to.month}月`;
}

// Wraps long titles/venues instead of truncating them, so a row can be taller
// than EXPORT_ROW_HEIGHT (its minimum). Row heights are measured off-screen
// before pagination (see recap-export-dialog.tsx), so this component must
// render identically in the measuring pass and in the captured page.
export function ExportEventRow({ event }: { event: Pick<Event, "id" | "eventDate" | "title" | "venue"> }) {
  return (
    <div
      style={{ minHeight: EXPORT_ROW_HEIGHT, borderColor: BORDER }}
      className="flex shrink-0 items-center gap-6 border-b py-5"
    >
      <div style={{ color: MUTED }} className="w-[130px] shrink-0 whitespace-nowrap text-[28px] leading-tight">
        {formatEventMonthDay(event)}
      </div>
      <div className="min-w-0 flex-1">
        <p style={{ color: INK }} className="text-[32px] font-semibold leading-tight [overflow-wrap:anywhere]">
          {event.title}
        </p>
        <p style={{ color: MUTED }} className="mt-1 text-[22px] leading-tight [overflow-wrap:anywhere]">
          {event.venue}
        </p>
      </div>
    </div>
  );
}

export function ExportSummaryPage({
  range,
  totalCount,
  monthlyCounts,
  topVenues,
}: {
  range: RecapRange;
  totalCount: number;
  monthlyCounts: { month: string; count: number }[];
  topVenues: { venue: string; count: number; rank: number }[];
}) {
  const height = summaryPageHeight(monthlyCounts.length, topVenues.length);
  const innerWidth = EXPORT_PAGE_WIDTH - EXPORT_PAGE_PADDING * 2;
  const chipWidth = (innerWidth - CHIP_GAP * (EXPORT_CHIPS_PER_ROW - 1)) / EXPORT_CHIPS_PER_ROW;

  return (
    <div
      style={{ width: EXPORT_PAGE_WIDTH, height, padding: EXPORT_PAGE_PADDING, backgroundColor: "#ffffff" }}
      className="flex flex-col"
    >
      <div className="flex items-baseline gap-3">
        <span style={{ color: BRAND }} className="text-[32px] font-bold">
          LiveList
        </span>
        <span style={{ color: MUTED }} className="text-[28px]">
          サマリー
        </span>
      </div>

      <p style={{ color: INK }} className="mt-6 text-[40px] font-semibold">
        {periodLabel(range)}
      </p>

      <div className="mt-4 flex items-baseline gap-3">
        <span style={{ color: INK }} className="text-[140px] font-bold leading-none">
          {totalCount}
        </span>
        <span style={{ color: MUTED }} className="text-[40px]">
          件
        </span>
      </div>

      <div className="flex flex-wrap" style={{ marginTop: EXPORT_CHIPS_TOP_MARGIN, gap: CHIP_GAP }}>
        {monthlyCounts.map(({ month, count }) => (
          <div
            key={month}
            style={{ width: chipWidth, height: EXPORT_CHIP_ROW_HEIGHT - CHIP_GAP, backgroundColor: BRAND_BG }}
            className="flex flex-col items-center justify-center rounded-2xl"
          >
            <span style={{ color: BRAND }} className="text-[24px]">
              {month}
            </span>
            <span style={{ color: INK }} className="text-[36px] font-semibold">
              {count}
            </span>
          </div>
        ))}
      </div>

      {topVenues.length > 0 && (
        <div style={{ marginTop: EXPORT_VENUE_SECTION_TOP_MARGIN }}>
          <p style={{ color: INK }} className="text-[30px] font-semibold">
            よく行く会場
          </p>
          <div className="flex flex-col" style={{ marginTop: EXPORT_VENUE_LIST_TOP_MARGIN }}>
            {topVenues.map((v) => (
              <div
                key={v.venue}
                style={{ height: EXPORT_VENUE_ROW_HEIGHT, borderColor: BORDER }}
                className="flex items-center justify-between gap-4 border-b"
              >
                <span style={{ color: INK }} className="min-w-0 truncate text-[28px]">
                  {v.rank}. {v.venue}
                </span>
                <span style={{ color: MUTED }} className="shrink-0 text-[28px]">
                  {v.count}件
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ExportEventsPage({
  range,
  pageIndex,
  pageCount,
  height,
  events,
}: {
  range: RecapRange;
  pageIndex: number;
  pageCount: number;
  /** Total page height, computed from measured row heights (eventsPageHeight). */
  height: number;
  events: Pick<Event, "id" | "eventDate" | "title" | "venue">[];
}) {

  return (
    <div
      style={{ width: EXPORT_PAGE_WIDTH, height, padding: EXPORT_PAGE_PADDING, backgroundColor: "#ffffff" }}
      className="flex flex-col"
    >
      <div
        style={{ height: EXPORT_LIST_HEADER_HEIGHT, borderColor: BRAND }}
        className="flex shrink-0 flex-col justify-center border-b-2"
      >
        <p style={{ color: INK }} className="text-[36px] font-semibold">
          {periodLabel(range)}
        </p>
        <p style={{ color: MUTED }} className="mt-2 text-[24px]">
          {pageIndex} / {pageCount}
        </p>
      </div>
      <div className="flex flex-col">
        {events.map((event) => (
          <ExportEventRow key={event.id} event={event} />
        ))}
      </div>
    </div>
  );
}
