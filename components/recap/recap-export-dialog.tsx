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
import { ExportEventsPage, ExportSummaryPage } from "@/components/recap/recap-export-pages";
import {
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
  const [exportPages, setExportPages] = React.useState<ExportPageSpec[] | null>(null);
  const [images, setImages] = React.useState<GeneratedImage[]>([]);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  function handleGenerateClick() {
    const eventPages = paginateEventsForExport(events);
    const pages: ExportPageSpec[] = [
      { kind: "summary", height: summaryPageHeight(monthlyCounts.length, topVenues.length) },
      ...eventPages.map(
        (pageEvents, i): ExportPageSpec => ({
          kind: "events",
          height: eventsPageHeight(pageEvents.length),
          events: pageEvents,
          pageIndex: i + 1,
          pageCount: eventPages.length,
        })
      ),
    ];
    pageRefs.current = [];
    setGenerating(true);
    setExportPages(pages);
  }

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
