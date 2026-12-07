"use client";

import * as React from "react";

import { ExportEventsPage, ExportSummaryPage } from "@/components/recap/recap-export-pages";
import {
  SAMPLE_RECAP_EVENTS,
  SAMPLE_RECAP_MONTHLY_COUNTS,
  SAMPLE_RECAP_RANGE,
  SAMPLE_RECAP_TOP_VENUES,
} from "@/components/about/sample-data";
import { EXPORT_PAGE_WIDTH, EXPORT_ROW_HEIGHT, eventsPageHeight, summaryPageHeight } from "@/lib/recap";

// Renders the サマリー page's export templates (the same components the real
// "画像で保存" captures with html-to-image) with sample data, scaled down to
// fit their column. Every sample row fits on one line, so the events page
// height can use EXPORT_ROW_HEIGHT directly instead of measuring rows.
export function SampleRecapImages() {
  const summaryHeight = summaryPageHeight(SAMPLE_RECAP_MONTHLY_COUNTS.length, SAMPLE_RECAP_TOP_VENUES.length);
  const eventsHeight = eventsPageHeight(SAMPLE_RECAP_EVENTS.length * EXPORT_ROW_HEIGHT);

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      <ScaledPage height={summaryHeight} label="サマリー画像の例 (1枚目)">
        <ExportSummaryPage
          range={SAMPLE_RECAP_RANGE}
          totalCount={SAMPLE_RECAP_EVENTS.length}
          monthlyCounts={SAMPLE_RECAP_MONTHLY_COUNTS}
          topVenues={SAMPLE_RECAP_TOP_VENUES}
        />
      </ScaledPage>
      <ScaledPage height={eventsHeight} label="サマリー画像の例 (2枚目)">
        <ExportEventsPage
          range={SAMPLE_RECAP_RANGE}
          pageIndex={1}
          pageCount={1}
          height={eventsHeight}
          events={SAMPLE_RECAP_EVENTS}
        />
      </ScaledPage>
    </div>
  );
}

/**
 * Shrinks a fixed EXPORT_PAGE_WIDTH-wide page to its container's width.
 * The scale needs the container's real width, so it's measured with a
 * ResizeObserver; until then the box keeps the right aspect ratio but the
 * page stays hidden.
 */
function ScaledPage({ height, label, children }: { height: number; label: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState<number | null>(null);

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / EXPORT_PAGE_WIDTH));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      style={{ aspectRatio: `${EXPORT_PAGE_WIDTH} / ${height}` }}
      className="relative self-start overflow-hidden rounded-md border shadow-xs"
    >
      <div
        inert
        style={{
          width: EXPORT_PAGE_WIDTH,
          transform: `scale(${scale ?? 0})`,
          visibility: scale === null ? "hidden" : undefined,
        }}
        className="absolute left-0 top-0 origin-top-left"
      >
        {children}
      </div>
    </div>
  );
}
