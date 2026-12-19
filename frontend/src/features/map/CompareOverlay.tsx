import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeftRight, TrendingDown, TrendingUp, X } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  CRITICAL_TIMELINE_YEARS,
  MAP_MAX_YEAR,
  MAP_MIN_YEAR,
  useMapStore,
} from "../../stores/mapStore";
import type { CompareSummary } from "../../types/api";

interface CompareOverlayProps {
  summary: CompareSummary | null;
  isLoading?: boolean;
}

function formatAreaDiff(diffKm2: number): string {
  const rounded = Math.round(diffKm2);
  const prefix = rounded > 0 ? "+" : "";
  return `${prefix}${rounded.toLocaleString("tr-TR")} km²`;
}

export function CompareOverlay({ summary, isLoading = false }: CompareOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const year = useMapStore((s) => s.year);
  const compareYear = useMapStore((s) => s.compareYear);
  const splitPercent = useMapStore((s) => s.compareSplitPercent);
  const setCompareYear = useMapStore((s) => s.setCompareYear);
  const setCompareSplitPercent = useMapStore((s) => s.setCompareSplitPercent);

  const updateSplitFromClientX = useCallback(
    (clientX: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPercent = ((clientX - rect.left) / rect.width) * 100;
      setCompareSplitPercent(rawPercent);
    },
    [setCompareSplitPercent],
  );

  if (compareYear === null) {
    return null;
  }

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    draggingRef.current = true;
    if (typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    updateSplitFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(event.clientX);
  };

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (
      typeof event.currentTarget.hasPointerCapture === "function" &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleDividerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setCompareSplitPercent(splitPercent - 5);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setCompareSplitPercent(splitPercent + 5);
    }
  };

  const totalDiff = summary?.total_area_diff_km2 ?? 0;
  const isPositiveDiff = totalDiff >= 0;

  return (
    <div
      ref={containerRef}
      data-testid="compare-overlay"
      className="pointer-events-none absolute inset-0 z-[440] overflow-hidden"
    >
      {/* Sürüklenebilir Dikey Perde Çizgisi */}
      <div
        style={{ left: `${splitPercent}%` }}
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent-brass shadow-plate"
      >
        <button
          type="button"
          role="slider"
          aria-label="Dönem kıyaslama perdesi konumu"
          aria-valuemin={10}
          aria-valuemax={90}
          aria-valuenow={Math.round(splitPercent)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleDividerKeyDown}
          className="pointer-events-auto absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border-2 border-accent-brass bg-elevated text-accent-brass shadow-drawer transition-transform duration-fast hover:scale-105"
        >
          <ArrowLeftRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {/* Üst Kıyaslama Kontrol ve Alan Değişimi Özet Rozeti */}
      <div className="pointer-events-auto absolute left-1/2 top-3 flex max-w-[calc(100%-6rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-folio border border-hairline-strong bg-elevated/95 px-3 py-2 shadow-drawer">
        <span className="inline-flex items-center gap-1.5 rounded-archival border border-accent-brass/40 bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-ink-primary tabular-nums">
          Sol: {year}
        </span>

        <div className="flex items-center gap-1.5">
          <label
            htmlFor="compare-year-select"
            className="text-xs font-medium text-ink-secondary"
          >
            Sağ:
          </label>
          <select
            id="compare-year-select"
            aria-label="Kıyaslanacak ikinci yıl"
            value={compareYear}
            onChange={(event) => setCompareYear(Number(event.target.value))}
            className="h-7 rounded-archival border border-hairline-strong bg-surface px-2 font-mono text-xs font-semibold text-accent-navy tabular-nums"
          >
            {!CRITICAL_TIMELINE_YEARS.includes(compareYear) ? (
              <option value={compareYear}>{compareYear}</option>
            ) : null}
            {CRITICAL_TIMELINE_YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            <option value={MAP_MIN_YEAR}>{MAP_MIN_YEAR}</option>
            <option value={MAP_MAX_YEAR}>{MAP_MAX_YEAR}</option>
          </select>
        </div>

        {/* Alan Değişimi Özet Rozeti */}
        {isLoading ? (
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            Hesaplanıyor...
          </span>
        ) : summary ? (
          <div
            data-testid="compare-summary-badge"
            className="flex flex-wrap items-center gap-2 border-l border-hairline pl-2 text-xs"
          >
            <span
              className={cn(
                "inline-flex items-center gap-1 font-mono font-semibold tabular-nums",
                isPositiveDiff ? "text-accent-olive" : "text-accent-crimson",
              )}
            >
              {isPositiveDiff ? (
                <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              )}
              {formatAreaDiff(totalDiff)}
            </span>
            <span className="hidden font-mono text-[11px] text-ink-secondary tabular-nums sm:inline">
              +{summary.newly_founded.length} yeni · -{summary.dissolved.length} sonlanan
            </span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => setCompareYear(null)}
          aria-label="Dönem kıyaslamasını kapat"
          className="rounded-archival p-1 text-ink-muted transition-colors duration-fast hover:bg-surface hover:text-ink-primary"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
