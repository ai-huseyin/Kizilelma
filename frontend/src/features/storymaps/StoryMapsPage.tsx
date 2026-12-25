import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Layers,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "../../components/ui";
import { mapApi, notebookApi, storyMapsApi } from "../../lib/api";
import { cn } from "../../lib/cn";
import { renderSafeMarkdown } from "../../lib/sanitize";
import { useAuthStore } from "../../stores/authStore";
import { useToastStore } from "../../stores/toastStore";
import { StoryMapCanvas } from "./StoryMapCanvas";

function StoryMapListView() {
  const navigate = useNavigate();

  const listQuery = useQuery({
    queryKey: ["story-maps", "list"],
    queryFn: ({ signal }) => storyMapsApi.list(signal),
    staleTime: 5 * 60 * 1000,
  });

  const items = listQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-xs uppercase tracking-wider text-accent-brass">
          Anlatımlı Tarih Turları
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-primary">StoryMaps</h1>
        <p className="mt-1 text-sm text-secondary">
          Harita üzerinde adım adım ilerleyen, dönem odaklı küratör anlatılarıyla tarihsel
          dönüşümleri keşfedin.
        </p>
      </div>

      {listQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton variant="block" className="h-52" />
          <Skeleton variant="block" className="h-52" />
          <Skeleton variant="block" className="h-52" />
        </div>
      ) : listQuery.isError ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} />}
          title="StoryMaps turları yüklenemedi"
          description="Sunucu ile bağlantı kurulurken bir hata oluştu."
          action={
            <Button variant="primary" size="sm" onClick={() => void listQuery.refetch()}>
              Yeniden Dene
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} />}
          title="Henüz yayınlanmış tarih turu yok"
          description="Editörlerimiz tarafından yeni StoryMap turları eklendiğinde burada listelenecektir."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((story) => (
            <Card key={story.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  {story.era_label ? (
                    <Badge variant="brass">{story.era_label}</Badge>
                  ) : (
                    <Badge variant="neutral">Tarih Turu</Badge>
                  )}
                  <span className="flex items-center gap-1 font-mono text-xs tabular-nums text-muted">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {story.estimated_minutes} dk
                  </span>
                </div>
                <CardTitle className="mt-2 text-2xl">{story.title}</CardTitle>
              </CardHeader>

              <CardContent>
                <p className="text-sm leading-relaxed text-secondary">
                  {story.subtitle ?? "Senkronize harita odaklamalı adım adım tarih anlatısı."}
                </p>
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
                <span className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-muted">
                  <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {story.step_count} Adım
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(`/storymaps/${encodeURIComponent(story.slug)}`)}
                >
                  Tura Başla
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function StoryMapPlayerView({ slug }: { slug: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const [stepIndex, setStepIndex] = useState(0);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["story-maps", "detail", slug],
    queryFn: ({ signal }) => storyMapsApi.getBySlug(slug, signal),
    staleTime: 5 * 60 * 1000,
  });

  const steps = useMemo(() => {
    const raw = detailQuery.data?.steps ?? [];
    return [...raw].sort((a, b) => a.step_order - b.step_order);
  }, [detailQuery.data]);

  const safeIndex = steps.length > 0 ? Math.min(stepIndex, steps.length - 1) : 0;
  const activeStep = steps[safeIndex] ?? null;

  useEffect(() => {
    setStepIndex(0);
  }, [slug]);

  const snapshotQuery = useQuery({
    queryKey: ["story-maps", "snapshot", activeStep?.target_year ?? null],
    queryFn: ({ signal }) =>
      mapApi.getSnapshot(
        {
          year: activeStep?.target_year ?? 1453,
          zoom: 5,
          includeRoutes: true,
        },
        signal,
      ),
    enabled: activeStep !== null,
    staleTime: 5 * 60 * 1000,
  });

  const sanitizedNarrationHtml = useMemo(
    () => renderSafeMarkdown(activeStep?.narration_md),
    [activeStep?.narration_md],
  );

  const handlePrev = () => setStepIndex((prev) => Math.max(0, prev - 1));
  const handleNext = () =>
    setStepIndex((prev) => Math.min(Math.max(0, steps.length - 1), prev + 1));

  const handleSaveStoryBookmark = async () => {
    if (!detailQuery.data) return;
    if (!user) {
      pushToast({
        title: "Giriş gerekli",
        description: "StoryMap turunu deftere kaydetmek için giriş yapın.",
        tone: "info",
      });
      navigate("/giris");
      return;
    }

    setIsSavingBookmark(true);
    try {
      await notebookApi.createItem({
        target_type: "story",
        target_id: detailQuery.data.id,
        target_year: activeStep?.target_year ?? null,
        title: detailQuery.data.title,
        note_md: detailQuery.data.subtitle ?? activeStep?.title ?? null,
      });
      await queryClient.invalidateQueries({ queryKey: ["notebook"] });
      pushToast({
        title: "Deftere kaydedildi",
        description: "StoryMap turu çalışma defterinize eklendi.",
        tone: "success",
      });
    } catch {
      pushToast({
        title: "Kayıt eklenemedi",
        description: "Deftere kaydedilirken bir hata oluştu.",
        tone: "error",
      });
    } finally {
      setIsSavingBookmark(false);
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <Skeleton variant="text" className="h-8 w-72" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton variant="block" className="h-[460px] lg:col-span-5" />
          <Skeleton variant="block" className="h-[460px] lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} />}
          title="StoryMap turu bulunamadı"
          description="Aradığınız tur kaldırılmış veya henüz yayınlanmamış olabilir."
          action={
            <Button variant="secondary" size="sm" onClick={() => navigate("/storymaps")}>
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              Turlara Dön
            </Button>
          }
        />
      </div>
    );
  }

  const story = detailQuery.data;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:h-[calc(100vh-4rem)]">
      {/* Üst Başlık & Geri Dönüş */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/storymaps")}>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Tüm Turlar
          </Button>
          <div>
            <h1 className="font-serif text-xl font-semibold text-primary sm:text-2xl">
              {story.title}
            </h1>
            {story.era_label && (
              <span className="font-mono text-xs tabular-nums text-accent-brass">
                {story.era_label} · {story.estimated_minutes} dk
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleSaveStoryBookmark()}
            disabled={isSavingBookmark}
          >
            <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            Deftere Kaydet
          </Button>
          {activeStep && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/?yil=${activeStep.target_year}`)}
            >
              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
              Atlasa Git ({activeStep.target_year})
            </Button>
          )}
        </div>
      </div>

      {/* Senkronize Oynatıcı: Sol/Alt Anlatım Kartı + Sağ/Üst Harita */}
      {activeStep ? (
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
          {/* Editoryal Serif Anlatım Kartı */}
          <Card className="order-2 flex flex-col justify-between overflow-hidden lg:order-1 lg:col-span-5">
            <CardHeader className="border-b border-hairline pb-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="brass" className="font-mono tabular-nums">
                  Adım {safeIndex + 1} / {steps.length}
                </Badge>
                <span className="font-mono text-sm font-semibold tabular-nums text-accent-crimson">
                  {activeStep.target_year}
                </span>
              </div>
              <CardTitle className="mt-2 font-serif text-2xl">{activeStep.title}</CardTitle>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto py-4">
              <div
                className="prose-archival font-serif text-base leading-relaxed text-primary"
                dangerouslySetInnerHTML={{ __html: sanitizedNarrationHtml }}
              />
            </CardContent>

            <CardFooter className="flex flex-col gap-3 border-t border-hairline pt-3">
              {/* Adım İlerleme Çubuğu */}
              <div className="flex w-full items-center gap-1.5" aria-label="Tur adımları">
                {steps.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    aria-label={`Adım ${idx + 1}: ${step.title}`}
                    onClick={() => setStepIndex(idx)}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      idx === safeIndex
                        ? "bg-accent-crimson"
                        : idx < safeIndex
                          ? "bg-accent-brass/60"
                          : "bg-border-hairline",
                    )}
                  />
                ))}
              </div>

              <div className="flex w-full items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrev}
                  disabled={safeIndex === 0}
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  Önceki Adım
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleNext}
                  disabled={safeIndex >= steps.length - 1}
                >
                  Sonraki Adım
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
            </CardFooter>
          </Card>

          {/* Senkronize Leaflet Haritası */}
          <div className="order-1 h-[340px] lg:order-2 lg:col-span-7 lg:h-full">
            <StoryMapCanvas
              snapshot={snapshotQuery.data ?? null}
              cameraBbox={activeStep.camera_bbox_json}
              focusStateId={activeStep.focus_state_id}
              focusEventId={activeStep.focus_event_id}
              targetYear={activeStep.target_year}
              isLoading={snapshotQuery.isFetching}
            />
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<Layers className="h-6 w-6" strokeWidth={1.5} />}
          title="Bu turda henüz adım bulunmuyor"
          description="Yakında bu tarih turuna adımlar eklenecektir."
        />
      )}
    </div>
  );
}

export function StoryMapsPage() {
  const { "*": splat } = useParams();
  const slug = splat?.trim() ?? "";

  if (slug.length > 0) {
    return <StoryMapPlayerView slug={slug} />;
  }

  return <StoryMapListView />;
}

export default StoryMapsPage;
