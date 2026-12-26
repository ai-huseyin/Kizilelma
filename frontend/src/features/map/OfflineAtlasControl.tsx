import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, HardDriveDownload, Trash2, WifiOff } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  clearOfflineAtlas,
  downloadOfflineAtlas,
  getOfflineAtlasMeta,
  type OfflineAtlasMeta,
  type OfflineDownloadProgress,
} from "../../lib/offlineAtlas";
import { CRITICAL_TIMELINE_YEARS } from "../../stores/mapStore";
import { useToastStore } from "../../stores/toastStore";

interface OfflineAtlasControlProps {
  criticalYears?: readonly number[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function OfflineAtlasControl({
  criticalYears = CRITICAL_TIMELINE_YEARS,
}: OfflineAtlasControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<OfflineDownloadProgress | null>(null);
  const [meta, setMeta] = useState<OfflineAtlasMeta | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const abortRef = useRef<AbortController | null>(null);
  const pushToast = useToastStore((s) => s.pushToast);

  useEffect(() => {
    void getOfflineAtlasMeta().then((loaded) => {
      if (loaded) setMeta(loaded);
    });

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      abortRef.current?.abort();
    };
  }, []);

  const handleDownload = async () => {
    if (isDownloading) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsDownloading(true);
    setProgress({ completed: 0, total: criticalYears.length, currentYear: criticalYears[0] ?? 1453, bytesEstimate: 0 });

    try {
      const nextMeta = await downloadOfflineAtlas(
        criticalYears,
        5,
        (step) => setProgress(step),
        controller.signal,
      );
      setMeta(nextMeta);
      pushToast({
        title: "Çevrimdışı atlas hazır",
        description: `${nextMeta.years.length} kritik yıl (${formatBytes(nextMeta.bytesEstimate)}) cihaza kaydedildi.`,
        tone: "success",
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      pushToast({
        title: "Atlas indirilemedi",
        description: "Ağ bağlantınızı kontrol edip tekrar deneyin.",
        tone: "error",
      });
    } finally {
      setIsDownloading(false);
      setProgress(null);
      abortRef.current = null;
    }
  };

  const handleClear = async () => {
    await clearOfflineAtlas();
    setMeta(null);
    pushToast({
      title: "Çevrimdışı paket temizlendi",
      description: "IndexedDB önbelleği silindi.",
      tone: "info",
    });
  };

  const percent =
    progress && progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Çevrimdışı atlas paketini yönet"
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-archival border px-2.5 text-xs font-medium shadow-plate transition-colors duration-fast",
          isOffline
            ? "border-accent-crimson bg-elevated text-accent-crimson"
            : meta
              ? "border-accent-olive/50 bg-elevated/95 text-accent-olive hover:bg-surface"
              : "border-hairline-strong bg-elevated/95 text-ink-primary hover:bg-surface",
        )}
      >
        {isOffline ? (
          <WifiOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        ) : meta ? (
          <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <HardDriveDownload className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {isOffline ? "Çevrimdışı" : meta ? "Atlas Hazır" : "Çevrimdışı Paket"}
        </span>
      </button>

      {isOpen ? (
        <div
          role="region"
          aria-label="Çevrimdışı Atlas Paketi (1200–1700)"
          className="absolute right-0 top-11 z-[470] w-64 rounded-folio border border-hairline-strong bg-elevated p-3 shadow-drawer"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Çevrimdışı Atlas (1200–1700)
            </p>
            {isOffline ? (
              <span className="rounded-archival bg-accent-crimson/10 px-1.5 py-0.5 text-[10px] font-medium text-accent-crimson">
                Ağ Yok
              </span>
            ) : null}
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
            Kritik yılların herkese açık sınır ve olay haritalarını cihazınıza kaydedin.
          </p>

          {isDownloading && progress ? (
            <div className="mt-3 space-y-1.5" aria-live="polite">
              <div className="flex items-center justify-between font-mono text-[11px] text-ink-secondary tabular-nums">
                <span>Yıl: {progress.currentYear}</span>
                <span>
                  {progress.completed}/{progress.total} ({percent}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full bg-accent-brass transition-all duration-fast"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          ) : null}

          {meta ? (
            <div className="mt-3 rounded-archival border border-hairline bg-surface/60 p-2 text-[11px] text-ink-secondary">
              <div className="flex items-center justify-between font-mono tabular-nums">
                <span>{meta.years.length} dönem</span>
                <span>{formatBytes(meta.bytesEstimate)}</span>
              </div>
              <p className="mt-0.5 text-[10px] text-ink-muted">
                Son indirme: {new Date(meta.downloadedAt).toLocaleDateString("tr-TR")}
              </p>
            </div>
          ) : null}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={isDownloading || isOffline}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-archival bg-accent-crimson px-2.5 py-1.5 text-xs font-medium text-elevated transition-colors duration-fast hover:bg-accent-crimson-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>
                {isDownloading
                  ? "İndiriliyor..."
                  : meta
                    ? "Paketi Güncelle"
                    : "Çevrimdışı Atlası İndir (1200–1700)"}
              </span>
            </button>

            {meta && !isDownloading ? (
              <button
                type="button"
                onClick={() => void handleClear()}
                aria-label="Çevrimdışı atlas paketini sil"
                className="inline-flex h-8 w-8 items-center justify-center rounded-archival border border-hairline bg-surface text-ink-secondary transition-colors duration-fast hover:border-accent-danger hover:text-accent-danger"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
