"use client";

import * as React from "react";
import type { Event } from "@prisma/client";
import { toPng, getFontEmbedCSS } from "html-to-image";
import { Download, ImageDown, Share } from "lucide-react";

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
import { XLogo } from "@/components/recap/x-logo";
import {
  EXPORT_PAGE_PADDING,
  EXPORT_PAGE_WIDTH,
  eventsPageHeight,
  paginateEventsForExport,
  recapShareText,
  summaryPageHeight,
  xPostIntentUrl,
  type RecapRange,
  type YearMonth,
} from "@/lib/recap";

type ExportPageSpec =
  | { kind: "summary"; height: number }
  | { kind: "events"; height: number; events: Event[]; pageIndex: number; pageCount: number };

type GeneratedImage = { dataUrl: string; filename: string };

/** What the generated images are for: the save preview, or sharing to X. */
type ExportRequest = { purpose: "save" } | { purpose: "share"; text: string };

/**
 * `link`: show the images for manual download plus a link to X's post intent (PC, or a
 * phone without file sharing). `share`: the share sheet was refused because the tap's user
 * activation expired while generating, so ask for one more tap that calls it again.
 */
type ShareDialogState = { images: GeneratedImage[]; text: string; mode: "link" | "share" };

type ShareSheetResult = "shared" | "cancelled" | "needs-gesture" | "failed";

function dataUrlToFile({ dataUrl, filename }: GeneratedImage): File {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], filename, { type: "image/png" });
}

/**
 * Phones (touch-first) that can share image files go through the OS share sheet, the only way
 * to hand X's app both text and images. Desktop browsers that implement it too (Safari, Chrome
 * on Windows) are excluded on purpose: there we open X's web composer in a new tab instead.
 */
function shareSheetData(images: GeneratedImage[], text: string): ShareData | null {
  if (typeof navigator.canShare !== "function") return null;
  if (!window.matchMedia("(pointer: coarse)").matches) return null;
  const data: ShareData = { files: images.map(dataUrlToFile), text };
  return navigator.canShare(data) ? data : null;
}

async function openShareSheet(data: ShareData): Promise<ShareSheetResult> {
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    if (error instanceof DOMException && error.name === "NotAllowedError") return "needs-gesture";
    return "failed";
  }
}

async function downloadImages(images: GeneratedImage[]) {
  for (const image of images) {
    const link = document.createElement("a");
    link.href = image.dataUrl;
    link.download = image.filename;
    link.click();
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

/** "まとめて保存", then `children` (extra actions, e.g. the X post link), then each image. */
function GeneratedImageList({ images, children }: { images: GeneratedImage[]; children?: React.ReactNode }) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => void downloadImages(images)}
      >
        <Download className="h-4 w-4" />
        まとめて保存
      </Button>
      {children}
      <div className="max-h-[60vh] space-y-4 overflow-y-auto">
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
    </>
  );
}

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
  // Which button started the in-flight generation (null = idle), for its "生成中..." label.
  const [generating, setGenerating] = React.useState<ExportRequest["purpose"] | null>(null);
  // Phase 1: render every event row off-screen to measure its (wrapped) height.
  const [measuring, setMeasuring] = React.useState(false);
  const [exportPages, setExportPages] = React.useState<ExportPageSpec[] | null>(null);
  const [images, setImages] = React.useState<GeneratedImage[]>([]);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [shareDialog, setShareDialog] = React.useState<ShareDialogState | null>(null);
  const requestRef = React.useRef<ExportRequest>({ purpose: "save" });
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  function startGenerating(request: ExportRequest) {
    requestRef.current = request;
    rowRefs.current = [];
    setGenerating(request.purpose);
    setMeasuring(true);
  }

  // Runs right after generation, still (ideally) within the click's user activation.
  const shareGeneratedImages = React.useCallback(
    async (generated: GeneratedImage[], text: string) => {
      const data = shareSheetData(generated, text);
      if (!data) {
        setShareDialog({ images: generated, text, mode: "link" });
        return;
      }
      const result = await openShareSheet(data);
      if (result === "needs-gesture") setShareDialog({ images: generated, text, mode: "share" });
      else if (result === "failed") toast("共有に失敗しました", "error");
    },
    [toast]
  );

  async function handleShareSheetRetry() {
    if (!shareDialog) return;
    const data = shareSheetData(shareDialog.images, shareDialog.text);
    const result = data ? await openShareSheet(data) : "failed";
    if (result === "shared") setShareDialog(null);
    else if (result === "failed" || result === "needs-gesture") toast("共有に失敗しました", "error");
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
          setGenerating(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [measuring, events, monthlyCounts.length, topVenues.length, toast]);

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
        const request = requestRef.current;
        if (request.purpose === "share") {
          void shareGeneratedImages(results, request.text);
        } else {
          setImages(results);
          setPreviewOpen(true);
        }
      } catch {
        if (!cancelled) toast("画像の生成に失敗しました", "error");
      } finally {
        if (!cancelled) {
          setExportPages(null);
          setGenerating(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [exportPages, range, toast, shareGeneratedImages]);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => startGenerating({ purpose: "save" })}
          disabled={generating !== null}
        >
          <ImageDown className="h-4 w-4" />
          {generating === "save" ? "生成中..." : "画像で保存"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => startGenerating({ purpose: "share", text: recapShareText(range, totalCount) })}
          disabled={generating !== null}
        >
          {generating === "share" ? (
            "生成中..."
          ) : (
            <>
              <XLogo />
              で共有
            </>
          )}
        </Button>
      </div>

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
          <GeneratedImageList images={images} />
        </DialogContent>
      </Dialog>

      <Dialog open={shareDialog !== null} onOpenChange={(open) => !open && setShareDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>X で共有</DialogTitle>
            <DialogDescription>
              {shareDialog?.mode === "share"
                ? "画像の準備ができました。共有先で X を選んでください。"
                : "画像をダウンロードして、X のポストに添付してください。"}
            </DialogDescription>
          </DialogHeader>
          {shareDialog &&
            (shareDialog.mode === "share" ? (
              <Button type="button" size="sm" className="w-full" onClick={() => void handleShareSheetRetry()}>
                <Share className="h-4 w-4" />
                共有する
              </Button>
            ) : (
              // Save first, then post: the post link sits right after "まとめて保存".
              <GeneratedImageList images={shareDialog.images}>
                <a
                  href={xPostIntentUrl(shareDialog.text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ size: "sm", className: "w-full" })}
                >
                  <XLogo inverted />
                  でポストする
                </a>
              </GeneratedImageList>
            ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
