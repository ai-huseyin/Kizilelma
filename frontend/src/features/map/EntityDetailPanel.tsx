import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookmarkPlus,
  Calendar,
  ChevronDown,
  ChevronUp,
  Crown,
  GraduationCap,
  Landmark,
  MapPin,
  ScrollText,
  X,
} from "lucide-react";
import { Badge, Button, Skeleton } from "../../components/ui";
import { mapApi, notebookApi } from "../../lib/api";
import { cn } from "../../lib/cn";
import { renderSafeMarkdown } from "../../lib/sanitize";
import { registerBackOverlayHandler } from "../../platform/capacitorBridge";
import { useAuthStore } from "../../stores/authStore";
import { useMapStore } from "../../stores/mapStore";
import { useToastStore } from "../../stores/toastStore";
import type { EventDetailResponse, StateDetailResponse } from "../../types/api";

export type SheetStage = "closed" | "summary" | "full";

const EVENT_TYPE_LABELS: Record<string, string> = {
  battle: "Muharebe",
  treaty: "Antlaşma",
  foundation: "Kuruluş",
  reform: "Islahat / Reform",
  discovery: "Keşif",
  crisis: "Kriz / Dönüm Noktası",
};

function SanitizedProse({ markdown }: { markdown: string | null | undefined }) {
  const safeHtml = useMemo(() => renderSafeMarkdown(markdown), [markdown]);
  if (!safeHtml) return null;

  return (
    <div
      className="space-y-2 text-sm leading-relaxed text-ink-secondary [&_h3]:font-serif [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-ink-primary [&_h4]:font-serif [&_h4]:text-sm [&_h4]:font-semibold [&_h4]:text-ink-primary [&_strong]:font-semibold [&_strong]:text-ink-primary [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5"
      // Sanitized strictly via DOMPurify in renderSafeMarkdown()
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}

interface StateContentProps {
  detail: StateDetailResponse;
  activeYear: number;
  onSelectYear: (year: number) => void;
  onSelectEvent: (slug: string, year: number) => void;
  onSaveNotebook: () => void;
  isSavingNotebook: boolean;
  onStartQuiz: () => void;
}

function StateDetailContent({
  detail,
  activeYear,
  onSelectYear,
  onSelectEvent,
  onSaveNotebook,
  isSavingNotebook,
  onStartQuiz,
}: StateContentProps) {
  return (
    <div className="space-y-5">
      {/* Üst Kimlik Başlığı */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="crimson">Devlet</Badge>
          <Badge variant="neutral">{detail.region_tag}</Badge>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {detail.founding_year} – {detail.dissolution_year ?? "Devam"}
          </span>
        </div>

        <h2 className="mt-2 font-serif text-2xl font-semibold text-ink-primary">
          {detail.name}
        </h2>

        {detail.capital_name ? (
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-secondary">
            <MapPin className="h-3.5 w-3.5 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
            Başkent: <span className="font-medium text-ink-primary">{detail.capital_name}</span>
          </p>
        ) : null}

        <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">{detail.short_summary}</p>
      </div>

      {/* Hızlı Aksiyonlar */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={onSaveNotebook}
          isLoading={isSavingNotebook}
        >
          <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Deftere Kaydet
        </Button>
        <Button size="sm" variant="primary" onClick={onStartQuiz}>
          <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Bu Devletten Quiz Başlat
        </Button>
      </div>

      {/* Seçili Yıldaki Aktif Hükümdar */}
      <section aria-label="Aktif hükümdar" className="rounded-archival border border-accent-brass/35 bg-surface p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-brass">
            <Crown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            Aktif Hükümdar ({activeYear})
          </span>
        </div>

        {detail.active_ruler ? (
          <div className="mt-2">
            <p className="font-serif text-lg font-semibold text-ink-primary">
              {detail.active_ruler.name}
              {detail.active_ruler.title ? (
                <span className="ml-1.5 font-sans text-xs font-normal text-ink-muted">
                  ({detail.active_ruler.title})
                </span>
              ) : null}
            </p>
            <p className="font-mono text-xs text-ink-secondary tabular-nums">
              Saltanat: {detail.active_ruler.reign_start_year} – {detail.active_ruler.reign_end_year}
            </p>
            {detail.active_ruler.biography_summary ? (
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                {detail.active_ruler.biography_summary}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-1.5 text-xs text-ink-muted">
            {activeYear} yılı için kayıtlı aktif hükümdar bulunmuyor.
          </p>
        )}
      </section>

      {/* Kronolojik Hükümdar Şeridi */}
      {detail.rulers.length > 0 ? (
        <section aria-label="Kronolojik hükümdar şeridi">
          <h3 className="font-serif text-base font-semibold text-ink-primary">
            Kronolojik Hükümdar Şeridi
          </h3>
          <ol className="mt-2 flex gap-2 overflow-x-auto pb-1.5">
            {detail.rulers.map((ruler) => {
              const isActiveRuler = detail.active_ruler?.id === ruler.id;
              return (
                <li key={ruler.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectYear(ruler.reign_start_year)}
                    className={cn(
                      "flex flex-col items-start rounded-archival border px-2.5 py-2 text-left transition-colors duration-fast",
                      isActiveRuler
                        ? "border-accent-brass bg-accent-brass/10 text-ink-primary"
                        : "border-hairline bg-surface/70 text-ink-secondary hover:border-hairline-strong hover:text-ink-primary",
                    )}
                  >
                    <span className="font-serif text-sm font-semibold">{ruler.name}</span>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {ruler.reign_start_year}–{ruler.reign_end_year}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* Detaylı Açıklama (DOMPurify Sanitize) */}
      {detail.full_description ? (
        <section aria-label="Tarihsel özet" className="border-t border-hairline pt-4">
          <h3 className="mb-2 font-serif text-base font-semibold text-ink-primary">
            Arşiv Notları
          </h3>
          <SanitizedProse markdown={detail.full_description} />
        </section>
      ) : null}

      {/* İlişkili Olaylar */}
      {detail.events.length > 0 ? (
        <section aria-label="İlişkili tarihsel olaylar" className="border-t border-hairline pt-4">
          <h3 className="font-serif text-base font-semibold text-ink-primary">
            İlişkili Olaylar ({detail.events.length})
          </h3>
          <ul className="mt-2 space-y-1.5">
            {detail.events.map((ev) => (
              <li key={ev.id}>
                <button
                  type="button"
                  onClick={() => onSelectEvent(ev.slug, ev.event_year)}
                  className="flex w-full items-center justify-between gap-2 rounded-archival border border-hairline bg-surface/60 px-3 py-2 text-left transition-colors duration-fast hover:border-accent-navy hover:bg-surface"
                >
                  <div className="min-w-0">
                    <p className="truncate font-serif text-sm font-semibold text-ink-primary">
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {EVENT_TYPE_LABELS[ev.event_type] ?? ev.event_type}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-accent-brass tabular-nums">
                    {ev.event_year}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

interface EventContentProps {
  detail: EventDetailResponse;
  onSelectState: (slug: string) => void;
  onSelectEvent: (slug: string, year: number) => void;
  onSaveNotebook: () => void;
  isSavingNotebook: boolean;
  onStartQuiz: () => void;
}

function EventDetailContent({
  detail,
  onSelectState,
  onSelectEvent,
  onSaveNotebook,
  isSavingNotebook,
  onStartQuiz,
}: EventContentProps) {
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="navy">{EVENT_TYPE_LABELS[detail.event_type] ?? detail.event_type}</Badge>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-accent-brass tabular-nums">
            <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            {detail.event_date_label ?? detail.event_year}
          </span>
        </div>

        <h2 className="mt-2 font-serif text-2xl font-semibold text-ink-primary">
          {detail.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{detail.summary}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={onSaveNotebook}
          isLoading={isSavingNotebook}
        >
          <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Deftere Kaydet
        </Button>
        <Button size="sm" variant="primary" onClick={onStartQuiz}>
          <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Bu Dönemden Quiz Başlat
        </Button>
      </div>

      {detail.participants.length > 0 ? (
        <section aria-label="Katılımcı devletler">
          <h3 className="font-serif text-base font-semibold text-ink-primary">
            Katılımcı Devletler
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {detail.participants.map((p) => (
              <button
                key={p.state_id}
                type="button"
                onClick={() => onSelectState(p.state_slug)}
                className="inline-flex items-center gap-1.5 rounded-archival border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary transition-colors duration-fast hover:border-accent-crimson"
              >
                <Landmark className="h-3 w-3 text-accent-crimson" strokeWidth={1.5} aria-hidden="true" />
                {p.state_name}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {detail.detail_md ? (
        <section aria-label="Olay ayrıntıları" className="border-t border-hairline pt-4">
          <h3 className="mb-2 font-serif text-base font-semibold text-ink-primary">
            Olay Kronolojisi ve Analizi
          </h3>
          <SanitizedProse markdown={detail.detail_md} />
        </section>
      ) : null}

      {detail.causes.length > 0 || detail.effects.length > 0 ? (
        <section aria-label="Neden-sonuç bağlantıları" className="space-y-3 border-t border-hairline pt-4">
          {detail.causes.length > 0 ? (
            <div>
              <h3 className="font-serif text-sm font-semibold text-ink-primary">
                Öncül Nedenler
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {detail.causes.map((link) => (
                  <li key={`cause-${link.event_id}`}>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(link.event_slug, link.event_year)}
                      className="w-full rounded-archival border border-hairline bg-surface/60 px-3 py-2 text-left hover:border-accent-brass"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif text-sm font-semibold text-ink-primary">
                          {link.event_title}
                        </span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {link.event_year}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-secondary">{link.explanation}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {detail.effects.length > 0 ? (
            <div>
              <h3 className="font-serif text-sm font-semibold text-ink-primary">
                Doğurduğu Sonuçlar
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {detail.effects.map((link) => (
                  <li key={`effect-${link.event_id}`}>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(link.event_slug, link.event_year)}
                      className="w-full rounded-archival border border-hairline bg-surface/60 px-3 py-2 text-left hover:border-accent-navy"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif text-sm font-semibold text-ink-primary">
                          {link.event_title}
                        </span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {link.event_year}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-secondary">{link.explanation}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

export function EntityDetailPanel() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const year = useMapStore((s) => s.year);
  const selectedStateSlug = useMapStore((s) => s.selectedStateSlug);
  const selectedEventSlug = useMapStore((s) => s.selectedEventSlug);
  const setYear = useMapStore((s) => s.setYear);
  const selectState = useMapStore((s) => s.selectState);
  const selectEvent = useMapStore((s) => s.selectEvent);
  const clearSelection = useMapStore((s) => s.clearSelection);

  const hasSelection = selectedStateSlug !== null || selectedEventSlug !== null;
  const [sheetStage, setSheetStage] = useState<SheetStage>("closed");
  const [isSavingNotebook, setIsSavingNotebook] = useState(false);
  const queryClient = useQueryClient();
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (hasSelection) {
      setSheetStage("summary");
    } else {
      setSheetStage("closed");
    }
  }, [hasSelection, selectedEventSlug, selectedStateSlug]);

  useEffect(() => {
    if (!hasSelection || sheetStage === "closed") return;
    return registerBackOverlayHandler(() => {
      setSheetStage("closed");
      clearSelection();
      return true;
    });
  }, [clearSelection, hasSelection, sheetStage]);

  const stateQuery = useQuery({
    queryKey: ["state-detail", selectedStateSlug, year],
    queryFn: ({ signal }) =>
      mapApi.getStateDetail(selectedStateSlug as string, year, signal),
    enabled: selectedStateSlug !== null,
  });

  const eventQuery = useQuery({
    queryKey: ["event-detail", selectedEventSlug],
    queryFn: ({ signal }) => mapApi.getEventDetail(selectedEventSlug as string, signal),
    enabled: selectedEventSlug !== null,
  });

  if (!hasSelection || sheetStage === "closed") {
    return null;
  }

  const handleClose = () => {
    setSheetStage("closed");
    clearSelection();
  };

  const handleSaveToNotebook = async () => {
    if (!user) {
      pushToast({
        title: "Giriş gerekli",
        description: "Çalışma defterine kayıt eklemek için hesabınıza giriş yapın.",
        tone: "info",
      });
      navigate("/giris");
      return;
    }

    setIsSavingNotebook(true);
    try {
      if (stateQuery.data) {
        await notebookApi.createItem({
          target_type: "state",
          target_id: stateQuery.data.id,
          target_year: year,
          title: `${stateQuery.data.name} (${year})`,
          note_md: stateQuery.data.short_summary,
        });
      } else if (eventQuery.data) {
        await notebookApi.createItem({
          target_type: "event",
          target_id: eventQuery.data.id,
          target_year: eventQuery.data.event_year,
          title: `${eventQuery.data.title} (${eventQuery.data.event_year})`,
          note_md: eventQuery.data.summary,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["notebook"] });
      pushToast({
        title: "Deftere kaydedildi",
        description: "Kayıt çalışma defterinize eklendi.",
        tone: "success",
      });
    } catch {
      pushToast({
        title: "Kayıt eklenemedi",
        description: "Deftere kaydedilirken bir sorun oluştu.",
        tone: "error",
      });
    } finally {
      setIsSavingNotebook(false);
    }
  };

  const handleStartQuiz = () => {
    const params = new URLSearchParams();
    if (stateQuery.data) {
      params.set("state", stateQuery.data.slug);
      params.set("year", String(year));
    } else if (eventQuery.data) {
      params.set("event", eventQuery.data.slug);
      params.set("year", String(eventQuery.data.event_year));
    }
    navigate(`/quiz?${params.toString()}`);
  };

  const handleSelectEventAndJump = (slug: string, eventYear: number) => {
    setYear(eventYear);
    selectEvent(slug);
  };

  // Touch/pointer drag on mobile bottom sheet handle to transition between closed / summary / full
  const handleSheetPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLElement && event.target.closest("button")) {
      return;
    }
    dragStartYRef.current = event.clientY;
    if (typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handleSheetPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const deltaY = event.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (
      typeof event.currentTarget.hasPointerCapture === "function" &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (deltaY < -40) {
      setSheetStage("full");
    } else if (deltaY > 40) {
      if (sheetStage === "full") {
        setSheetStage("summary");
      } else {
        handleClose();
      }
    }
  };

  const isLoading =
    (selectedStateSlug !== null && stateQuery.isLoading) ||
    (selectedEventSlug !== null && eventQuery.isLoading);
  const hasError =
    (selectedStateSlug !== null && stateQuery.isError) ||
    (selectedEventSlug !== null && eventQuery.isError);

  const panelBody = isLoading ? (
    <div className="space-y-3" aria-label="Detay bilgileri yükleniyor">
      <Skeleton variant="text" className="h-6 w-2/3" />
      <Skeleton variant="text" className="h-4 w-1/2" />
      <Skeleton variant="block" className="h-24" />
      <Skeleton variant="block" className="h-32" />
    </div>
  ) : hasError ? (
    <div role="alert" className="rounded-archival border border-accent-danger/40 bg-surface p-4 text-sm text-accent-danger">
      Seçili arşiv kaydı yüklenemedi. Lütfen tekrar deneyin.
    </div>
  ) : selectedStateSlug && stateQuery.data ? (
    <StateDetailContent
      detail={stateQuery.data}
      activeYear={year}
      onSelectYear={setYear}
      onSelectEvent={handleSelectEventAndJump}
      onSaveNotebook={() => void handleSaveToNotebook()}
      isSavingNotebook={isSavingNotebook}
      onStartQuiz={handleStartQuiz}
    />
  ) : selectedEventSlug && eventQuery.data ? (
    <EventDetailContent
      detail={eventQuery.data}
      onSelectState={selectState}
      onSelectEvent={handleSelectEventAndJump}
      onSaveNotebook={() => void handleSaveToNotebook()}
      isSavingNotebook={isSavingNotebook}
      onStartQuiz={handleStartQuiz}
    />
  ) : null;

  return (
    <aside
      data-testid="entity-detail-panel"
      data-sheet-stage={sheetStage}
      aria-label={selectedStateSlug ? "Devlet bilgi paneli" : "Tarihsel olay bilgi paneli"}
      className={cn(
        "fixed inset-x-0 bottom-14 z-[480] flex flex-col border-t border-hairline-strong bg-elevated shadow-drawer transition-[height,transform] duration-panel ease-archival",
        "md:absolute md:inset-y-0 md:left-auto md:right-0 md:bottom-0 md:h-full md:w-[390px] md:border-l md:border-t-0",
        sheetStage === "full" ? "h-[82vh] rounded-t-folio md:rounded-none" : "h-[42vh] rounded-t-folio md:rounded-none",
      )}
    >
      {/* Mobil Sürüklenebilir Bottom Sheet Tutamacı */}
      <div
        data-testid="bottom-sheet-handle"
        onPointerDown={handleSheetPointerDown}
        onPointerUp={handleSheetPointerUp}
        className="flex cursor-grab items-center justify-between border-b border-hairline px-4 py-2 active:cursor-grabbing md:hidden"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSheetStage(sheetStage === "full" ? "summary" : "full")}
            aria-label={
              sheetStage === "full" ? "Paneli özet boyutuna indir" : "Paneli tam ekran aç"
            }
            className="inline-flex items-center gap-1 rounded-archival border border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-secondary"
          >
            {sheetStage === "full" ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Özet
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Tam Görünüm
              </>
            )}
          </button>
        </div>

        <span className="h-1 w-10 rounded-full bg-hairline-strong" aria-hidden="true" />

        <button
          type="button"
          onClick={handleClose}
          aria-label="Bilgi panelini kapat"
          className="rounded-archival p-1 text-ink-muted hover:bg-surface hover:text-ink-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {/* Masaüstü Editoryal Drawer Üst Şeridi */}
      <div className="hidden items-center justify-between border-b border-hairline px-5 py-3 md:flex">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {selectedStateSlug ? (
            <>
              <Landmark className="h-3.5 w-3.5 text-accent-crimson" strokeWidth={1.5} aria-hidden="true" />
              Devlet Fişi
            </>
          ) : (
            <>
              <ScrollText className="h-3.5 w-3.5 text-accent-navy" strokeWidth={1.5} aria-hidden="true" />
              Olay Kaydı
            </>
          )}
        </span>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Bilgi panelini kapat"
          className="rounded-archival p-1 text-ink-muted transition-colors duration-fast hover:bg-surface hover:text-ink-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {/* Kaydırılabilir İçerik */}
      <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5 md:py-5">{panelBody}</div>
    </aside>
  );
}
