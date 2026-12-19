import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Columns2, Pause, Play } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  CRITICAL_TIMELINE_YEARS,
  MAP_MAX_YEAR,
  MAP_MIN_YEAR,
  useMapStore,
  type PlaybackSpeed,
} from "../../stores/mapStore";
import type { TimelineMarkerItem } from "../../types/api";

const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [1, 2, 5];

const DEFAULT_MARKER_LABELS: Record<number, string> = {
  1243: "Kösedağ",
  1299: "Osmanlı Kuruluşu",
  1402: "Ankara Muharebesi",
  1453: "İstanbul'un Fethi",
  1517: "Ridaniye",
  1526: "Mohaç",
  1571: "İnebahtı",
  1683: "II. Viyana",
  1699: "Karlofça",
};

const SPEED_INTERVAL_MS: Record<PlaybackSpeed, number> = {
  1: 900,
  2: 450,
  5: 180,
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    return true;
  }
  return target.isContentEditable;
}

interface TimelineBarProps {
  markers?: TimelineMarkerItem[];
  className?: string;
}

export function TimelineBar({ markers, className }: TimelineBarProps) {
  const year = useMapStore((s) => s.year);
  const compareYear = useMapStore((s) => s.compareYear);
  const isPlaying = useMapStore((s) => s.isPlaying);
  const playbackSpeed = useMapStore((s) => s.playbackSpeed);
  const selectedStateSlug = useMapStore((s) => s.selectedStateSlug);
  const selectedEventSlug = useMapStore((s) => s.selectedEventSlug);

  const setYear = useMapStore((s) => s.setYear);
  const stepYear = useMapStore((s) => s.stepYear);
  const togglePlaying = useMapStore((s) => s.togglePlaying);
  const setPlaybackSpeed = useMapStore((s) => s.setPlaybackSpeed);
  const toggleCompareMode = useMapStore((s) => s.toggleCompareMode);
  const setCompareYear = useMapStore((s) => s.setCompareYear);
  const clearSelection = useMapStore((s) => s.clearSelection);

  // Playback interval loop
  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = SPEED_INTERVAL_MS[playbackSpeed];
    const id = window.setInterval(() => {
      stepYear(1);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [isPlaying, playbackSpeed, stepYear]);

  // Global keyboard shortcuts: Space (play/pause), ArrowLeft/ArrowRight (step year), Esc (close drawer/compare)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        togglePlaying();
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepYear(event.shiftKey ? -10 : -1);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepYear(event.shiftKey ? 10 : 1);
        return;
      }

      if (event.key === "Escape") {
        if (selectedStateSlug || selectedEventSlug) {
          event.preventDefault();
          clearSelection();
        } else if (compareYear !== null) {
          event.preventDefault();
          setCompareYear(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    clearSelection,
    compareYear,
    selectedEventSlug,
    selectedStateSlug,
    setCompareYear,
    stepYear,
    togglePlaying,
  ]);

  const resolvedMarkers = CRITICAL_TIMELINE_YEARS.map((criticalYear) => {
    const apiMatch = markers?.find((item) => item.year === criticalYear);
    return {
      year: criticalYear,
      label: apiMatch?.label ?? DEFAULT_MARKER_LABELS[criticalYear] ?? String(criticalYear),
    };
  });

  const progressPercent = ((year - MAP_MIN_YEAR) / (MAP_MAX_YEAR - MAP_MIN_YEAR)) * 100;

  return (
    <section
      aria-label="İnteraktif zaman çizelgesi"
      className={cn(
        "rounded-folio border border-hairline-strong bg-elevated/95 px-3 py-2.5 shadow-drawer sm:px-4 sm:py-3",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Sol: Oynat/Duraklat, Adım ve Hız */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlaying}
            aria-label={isPlaying ? "Zaman çizelgesini duraklat" : "Zaman çizelgesini oynat"}
            aria-pressed={isPlaying}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-archival border transition-colors duration-fast",
              isPlaying
                ? "border-accent-crimson bg-accent-crimson text-elevated"
                : "border-hairline-strong bg-surface text-ink-primary hover:border-accent-brass hover:text-accent-crimson",
            )}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center overflow-hidden rounded-archival border border-hairline bg-surface">
            <button
              type="button"
              onClick={() => stepYear(-1)}
              disabled={year <= MAP_MIN_YEAR}
              aria-label="Bir yıl geri"
              className="flex h-8 w-7 items-center justify-center border-r border-hairline text-ink-secondary transition-colors duration-fast hover:bg-elevated hover:text-ink-primary disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepYear(1)}
              disabled={year >= MAP_MAX_YEAR}
              aria-label="Bir yıl ileri"
              className="flex h-8 w-7 items-center justify-center text-ink-secondary transition-colors duration-fast hover:bg-elevated hover:text-ink-primary disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Oynatma hızı"
            className="flex items-center overflow-hidden rounded-archival border border-hairline bg-surface"
          >
            {PLAYBACK_SPEEDS.map((speed) => {
              const active = playbackSpeed === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackSpeed(speed)}
                  aria-pressed={active}
                  className={cn(
                    "h-8 px-2 font-mono text-xs tabular-nums transition-colors duration-fast",
                    active
                      ? "bg-accent-brass text-elevated font-semibold"
                      : "text-ink-secondary hover:bg-elevated hover:text-ink-primary",
                  )}
                >
                  {speed}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Orta: JetBrains Mono Tabular-Nums Yıl Göstergesi */}
        <div className="flex items-baseline gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Yıl
          </span>
          <output
            data-testid="timeline-active-year"
            aria-live="polite"
            className="font-mono text-2xl font-semibold leading-none text-accent-brass tabular-nums sm:text-3xl"
          >
            {year}
          </output>
          {compareYear !== null ? (
            <span className="font-mono text-xs text-accent-navy tabular-nums">
              vs {compareYear}
            </span>
          ) : null}
        </div>

        {/* Sağ: Kıyaslama Modu ve Kısayol İpucu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCompareMode}
            aria-pressed={compareYear !== null}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-archival border px-2.5 text-xs font-medium transition-colors duration-fast",
              compareYear !== null
                ? "border-accent-navy bg-accent-navy text-elevated"
                : "border-hairline-strong bg-surface text-ink-primary hover:border-accent-navy hover:text-accent-navy",
            )}
          >
            <Columns2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{compareYear !== null ? "Kıyaslamayı Kapat" : "Dönem Kıyasla"}</span>
          </button>

          <span className="hidden font-mono text-[10px] text-ink-muted tabular-nums lg:inline">
            Space · ←/→ · Esc
          </span>
        </div>
      </div>

      {/* Yıl Kaydırıcısı */}
      <div className="mt-2.5">
        <div className="relative flex items-center">
          <label htmlFor="atlas-year-slider" className="sr-only">
            Tarihsel yıl seçici (1200–1700)
          </label>
          <input
            id="atlas-year-slider"
            type="range"
            min={MAP_MIN_YEAR}
            max={MAP_MAX_YEAR}
            step={1}
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            style={{
              background: `linear-gradient(to right, var(--accent-brass) 0%, var(--accent-brass) ${progressPercent}%, var(--border-hairline) ${progressPercent}%, var(--border-hairline) 100%)`,
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-accent-crimson focus-visible:outline-none"
          />
        </div>

        {/* Kritik Tarih İşaretçileri */}
        <div
          className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Kritik tarih işaretçileri"
        >
          {resolvedMarkers.map((marker) => {
            const isCurrent = year === marker.year;
            return (
              <button
                key={marker.year}
                type="button"
                onClick={() => setYear(marker.year)}
                title={`${marker.year} — ${marker.label}`}
                aria-label={`${marker.year}: ${marker.label}`}
                aria-pressed={isCurrent}
                className={cn(
                  "shrink-0 rounded-archival border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors duration-fast",
                  isCurrent
                    ? "border-accent-crimson bg-accent-crimson text-elevated font-semibold"
                    : "border-hairline bg-surface/80 text-ink-secondary hover:border-accent-brass hover:text-ink-primary",
                )}
              >
                {marker.year}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
