"use client";

import * as React from "react";
import type { Event } from "@prisma/client";
import { toPng, getFontEmbedCSS } from "html-to-image";
import { Download, ImageDown } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import { ExportEventRow, ExportEventsPage, ExportSummaryPage } from "@/components/recap/recap-export-pages";
import {
  EXPORT_PAGE_PADDING,
  EXPORT_PAGE_WIDTH,
  eventsPageHeight,
  paginateEventsForExport,
  summaryPageHeight,
  type RecapRange,
  type YearMonth,
} from "@/lib/recap";

type ExportPageSpec =
  | { kind: "summary"; height: number }
  | { kind: "events"; height: number; events: Event[]; pageIndex: number; pageCount: number };

type GeneratedImage = { dataUrl: string; filename: string };

function rangeKey(range: RecapRange): string {
  const fmt = ({ year, month }: YearMonth) => `${year}${String(month).padStart(2, "0")}`;
  return `${fmt(range.from)}-${fmt(range.to)}`;
}

export function RecapExportDialog({
  range,
  totalCount,
  monthlyCounts,
  topVenues,
  events,
}: {
  range: RecapRange;
  totalCount: number;
  monthlyCounts: { month: string; count: number }[];
  topVenues: { venue: string; count: number; rank: number }[];
  events: Event[];
}) {
  const { toast } = useToast();
  const [generating, setGenerating] = React.useState(false);
  // Phase 1: render every event row off-screen to measure its (wrapped) height.
  const [measuring, setMeasuring] = React.useState(false);
  const [exportPages, setExportPages] = React.useState<ExportPageSpec[] | null>(null);
  const [images, setImages] = React.useState<GeneratedImage[]>([]);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  function handleGenerateClick() {
    rowRefs.current = [];
    setGenerating(true);
    setMeasuring(true);
  }

  // Phase 1 -> 2: once the measuring rows are rendered (and fonts are loaded,
  // since wrapping depends on them), read each row's real height, paginate by
  // those heights, then hand the page specs to the capture effect below.
  React.useEffect(() => {
    if (!measuring) return;
    let cancelled = false;

    (async () => {
      try {
        await document.fonts.ready;
        if (cancelled) return;
        const heights = events.map((_, i) => {
          const node = rowRefs.current[i];
          if (!node) throw new Error("row not rendered");
          return node.getBoundingClientRect().height;
        });
        const indexPages = paginateEventsForExport(
          events.map((_, i) => i),
          heights
        );
        const pages: ExportPageSpec[] = [
          { kind: "summary", height: summaryPageHeight(monthlyCounts.length, topVenues.length) },
          ...indexPages.map(
            (indices, i): ExportPageSpec => ({
              kind: "events",
              height: eventsPageHeight(indices.reduce((sum, idx) => sum + heights[idx], 0)),
              events: indices.map((idx) => events[idx]),
              pageIndex: i + 1,
              pageCount: indexPages.length,
            })
          ),
        ];
        pageRefs.current = [];
        setMeasuring(false);
        setExportPages(pages);
      } catch {
        if (!cancelled) {
          toast("画像の生成に失敗しました", "error");
          setMeasuring(false);
          setGenerating(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [measuring, events, monthlyCounts.length, topVenues.length, toast]);

  function handleDownloadAll() {
    (async () => {
      for (const image of images) {
        const link = document.createElement("a");
        link.href = image.dataUrl;
        link.download = image.filename;
        link.click();
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    })();
  }

  React.useEffect(() => {
    if (!exportPages) return;
    let cancelled = false;

    (async () => {
      try {
        await document.fonts.ready;
        const filenamePrefix = `livelist-recap-${rangeKey(range)}`;
        let fontEmbedCSS: string | undefined;
        const results: GeneratedImage[] = [];

        for (let i = 0; i < exportPages.length; i++) {
          const node = pageRefs.current[i];
          if (!node) continue;
          if (fontEmbedCSS === undefined) {
            fontEmbedCSS = await getFontEmbedCSS(node);
          }
          const dataUrl = await toPng(node, {
            pixelRatio: 1,
            width: EXPORT_PAGE_WIDTH,
            height: exportPages[i].height,
            backgroundColor: "#ffffff",
            fontEmbedCSS,
          });
          results.push({ dataUrl, filename: `${filenamePrefix}-${i + 1}.png` });
        }

        if (cancelled) return;
        setImages(results);
        setPreviewOpen(true);
      } catch {
        if (!cancelled) toast("画像の生成に失敗しました", "error");
      } finally {
        if (!cancelled) {
          setExportPages(null);
          setGenerating(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [exportPages, range, toast]);

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={handleGenerateClick} disabled={generating}>
        <ImageDown className="h-4 w-4" />
        {generating ? "生成中..." : "画像で保存"}
      </Button>

      {measuring && (
        <div style={{ position: "fixed", top: -100000, left: 0, pointerEvents: "none" }} aria-hidden>
          <div
            style={{ width: EXPORT_PAGE_WIDTH - EXPORT_PAGE_PADDING * 2, backgroundColor: "#ffffff" }}
            className="flex flex-col"
          >
            {events.map((event, i) => (
              <div
                key={event.id}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
              >
                <ExportEventRow event={event} />
              </div>
            ))}
          </div>
        </div>
      )}

      {exportPages && (
        <div style={{ position: "fixed", top: -100000, left: 0, pointerEvents: "none" }} aria-hidden>
          {exportPages.map((page, i) => (
            <div
              key={i}
              ref={(el) => {
                pageRefs.current[i] = el;
              }}
              style={{ width: EXPORT_PAGE_WIDTH }}
            >
              {page.kind === "summary" ? (
                <ExportSummaryPage
                  range={range}
                  totalCount={totalCount}
                  monthlyCounts={monthlyCounts}
                  topVenues={topVenues}
                />
              ) : (
                <ExportEventsPage
                  range={range}
                  pageIndex={page.pageIndex}
                  pageCount={page.pageCount}
                  height={page.height}
                  events={page.events}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>画像を保存</DialogTitle>
            <DialogDescription>
              {images.length}枚の画像を生成しました。それぞれダウンロードできます。
            </DialogDescription>
          </DialogHeader>
          <Button type="button" variant="default" size="sm" className="w-full" onClick={handleDownloadAll}>
            <Download className="h-4 w-4" />
            まとめて保存
          </Button>
          <div className="max-h-[70vh] space-y-4 overflow-y-auto">
            {images.map((image, i) => (
              <div key={image.filename} className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- クライアント生成の data URL なので next/image の最適化対象外 */}
                <img src={image.dataUrl} alt={`サマリー画像 ${i + 1}`} className="w-full rounded-md border" />
                <a
                  href={image.dataUrl}
                  download={image.filename}
                  className={buttonVariants({ variant: "outline", size: "sm", className: "w-full" })}
                >
                  <Download className="h-4 w-4" />
                  {i + 1}枚目をダウンロード
                </a>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
