import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Compass,
  GraduationCap,
  KeyRound,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge, Button, Card } from "../../components/ui";
import { ApiError, mapApi, quizzesApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import type {
  BorderFeatureProperties,
  MapGeoJSONFeature,
  QuestionDifficulty,
  QuestionType,
  QuizMode,
  QuizSessionStartResponse,
} from "../../types/api";

interface QuizSetupPageProps {
  onSessionStarted: (session: QuizSessionStartResponse) => void;
}

interface StateOption {
  id: string;
  name: string;
  slug: string;
}

const QUESTION_TYPE_OPTIONS: readonly { value: QuestionType; label: string; hint: string }[] = [
  { value: "mcq", label: "Çoktan Seçmeli", hint: "Klavye 1–4" },
  { value: "map_click", label: "Harita İşaretleme", hint: "PostGIS konum" },
  { value: "chronology", label: "Kronoloji", hint: "Olay sıralama" },
  { value: "cause_effect_match", label: "Neden–Sonuç", hint: "Çift eşleştirme" },
];

const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20] as const;

export function QuizSetupPage({ onSessionStarted }: QuizSetupPageProps) {
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = Boolean(user);

  const initialStateSlug = searchParams.get("state");
  const initialYearParam = searchParams.get("year");
  const initialYearFromParam = searchParams.get("year_from");
  const initialYearToParam = searchParams.get("year_to");

  const parsedYear = initialYearParam ? Number(initialYearParam) : NaN;
  const parsedFrom = initialYearFromParam ? Number(initialYearFromParam) : NaN;
  const parsedTo = initialYearToParam ? Number(initialYearToParam) : NaN;

  const [yearFrom, setYearFrom] = useState<number>(() => {
    if (!Number.isNaN(parsedFrom)) return Math.max(1200, Math.min(1700, parsedFrom));
    if (!Number.isNaN(parsedYear)) return Math.max(1200, parsedYear - 50);
    return 1200;
  });
  const [yearTo, setYearTo] = useState<number>(() => {
    if (!Number.isNaN(parsedTo)) return Math.max(1200, Math.min(1700, parsedTo));
    if (!Number.isNaN(parsedYear)) return Math.min(1700, parsedYear + 50);
    return 1700;
  });
  const [stateId, setStateId] = useState<string>("");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | "">("");
  const [count, setCount] = useState<number>(10);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    "mcq",
    "map_click",
    "chronology",
    "cause_effect_match",
  ]);
  const [mode, setMode] = useState<QuizMode>("standard");
  const [joinCode, setJoinCode] = useState<string>("");
  const [isStarting, setIsStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Resolve prefilled state slug from Atlas detail panel (?state=slug)
  const prefilledStateQuery = useQuery({
    queryKey: ["quiz-prefill-state", initialStateSlug],
    queryFn: ({ signal }) => mapApi.getStateDetail(initialStateSlug ?? "", undefined, signal),
    enabled: Boolean(initialStateSlug),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (prefilledStateQuery.data) {
      setStateId(prefilledStateQuery.data.id);
    }
  }, [prefilledStateQuery.data]);

  // Load state list across representative eras for dropdown filter
  const statesCatalogQuery = useQuery({
    queryKey: ["quiz-states-catalog"],
    queryFn: async ({ signal }) => {
      const snapshots = await Promise.all([
        mapApi.getSnapshot({ year: 1350, zoom: 4, includeRoutes: false, window: 0 }, signal),
        mapApi.getSnapshot({ year: 1453, zoom: 4, includeRoutes: false, window: 0 }, signal),
        mapApi.getSnapshot({ year: 1600, zoom: 4, includeRoutes: false, window: 0 }, signal),
      ]);
      const byId = new Map<string, StateOption>();
      for (const snap of snapshots) {
        for (const feature of snap.features as MapGeoJSONFeature[]) {
          if (feature.properties.feature_kind === "border") {
            const props = feature.properties as BorderFeatureProperties;
            if (!byId.has(props.state_id)) {
              byId.set(props.state_id, {
                id: props.state_id,
                name: props.state_name,
                slug: props.state_slug,
              });
            }
          }
        }
      }
      return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name, "tr"));
    },
    staleTime: 5 * 60_000,
  });

  const stateOptions = useMemo(() => {
    const base = statesCatalogQuery.data ?? [];
    if (
      prefilledStateQuery.data &&
      !base.some((item) => item.id === prefilledStateQuery.data.id)
    ) {
      return [
        {
          id: prefilledStateQuery.data.id,
          name: prefilledStateQuery.data.name,
          slug: prefilledStateQuery.data.slug,
        },
        ...base,
      ];
    }
    return base;
  }, [prefilledStateQuery.data, statesCatalogQuery.data]);

  const toggleQuestionType = (qType: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(qType) ? prev.filter((item) => item !== qType) : [...prev, qType],
    );
  };

  const handleStartQuiz = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedCode = joinCode.trim().toUpperCase();
    if (trimmedCode.length > 0 && trimmedCode.length !== 6) {
      setErrorMessage("Öğretmen katılım kodu tam olarak 6 karakter olmalıdır.");
      return;
    }

    if (trimmedCode.length === 0 && yearTo < yearFrom) {
      setErrorMessage("Bitiş yılı başlangıç yılından küçük olamaz.");
      return;
    }

    if (trimmedCode.length === 0 && selectedTypes.length === 0) {
      setErrorMessage("En az bir soru tipi seçmelisiniz.");
      return;
    }

    setIsStarting(true);
    try {
      const payload =
        trimmedCode.length === 6
          ? { join_code: trimmedCode, count }
          : {
              year_from: yearFrom,
              year_to: yearTo,
              state_id: stateId || null,
              difficulty: difficulty || null,
              question_types: selectedTypes,
              count,
              mode,
            };

      const session = await quizzesApi.startSession(payload);
      onSessionStarted(session);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Sınav oturumu başlatılırken beklenmeyen bir hata oluştu.");
      }
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-accent-brass">
            <GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Değerlendirme Stüdyosu</span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-ink-primary">
            Dinamik Quiz Stüdyosu
          </h1>
          <p className="max-w-2xl text-sm text-ink-secondary">
            1200–1700 dönemine ait çoktan seçmeli, harita işaretleme, kronoloji ve neden–sonuç
            sorularıyla tarihsel bilginizi sınayın.
          </p>
        </div>

        {prefilledStateQuery.data ? (
          <Badge variant="crimson">
            Atlas Bağlamı: {prefilledStateQuery.data.name}
          </Badge>
        ) : null}
      </header>

      <form onSubmit={(e) => void handleStartQuiz(e)} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Card className="space-y-5 p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="font-serif text-xl font-semibold text-ink-primary">
                Sınav Kapsamı ve Filtreler
              </h2>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {yearFrom}–{yearTo}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="block font-medium text-ink-primary">Başlangıç Yılı</span>
                <input
                  type="number"
                  min={1200}
                  max={1700}
                  value={yearFrom}
                  onChange={(e) => setYearFrom(Number(e.target.value) || 1200)}
                  className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink-primary"
                />
              </label>

              <label className="space-y-1.5 text-sm">
                <span className="block font-medium text-ink-primary">Bitiş Yılı</span>
                <input
                  type="number"
                  min={1200}
                  max={1700}
                  value={yearTo}
                  onChange={(e) => setYearTo(Number(e.target.value) || 1700)}
                  className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink-primary"
                />
              </label>

              <label className="space-y-1.5 text-sm">
                <span className="block font-medium text-ink-primary">Devlet Seçimi</span>
                <select
                  value={stateId}
                  onChange={(e) => setStateId(e.target.value)}
                  className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary"
                >
                  <option value="">Tüm Devletler</option>
                  {stateOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-sm">
                <span className="block font-medium text-ink-primary">Zorluk Seviyesi</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty | "")}
                  className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary"
                >
                  <option value="">Karma Zorluk</option>
                  <option value="easy">Kolay</option>
                  <option value="medium">Orta</option>
                  <option value="hard">Zor</option>
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink-primary">Soru Sayısı</span>
              <div className="flex flex-wrap gap-2">
                {QUESTION_COUNT_OPTIONS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCount(num)}
                    className={`rounded-archival border px-3.5 py-1.5 font-mono text-sm tabular-nums transition-colors duration-fast ${
                      count === num
                        ? "border-accent-crimson bg-accent-crimson text-elevated"
                        : "border-hairline bg-canvas text-ink-secondary hover:bg-surface hover:text-ink-primary"
                    }`}
                  >
                    {num} Soru
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink-primary">Soru Tipleri</span>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {QUESTION_TYPE_OPTIONS.map((item) => {
                  const active = selectedTypes.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleQuestionType(item.value)}
                      className={`flex items-center justify-between rounded-archival border px-3 py-2.5 text-left text-sm transition-colors duration-fast ${
                        active
                          ? "border-accent-brass bg-surface text-ink-primary"
                          : "border-hairline bg-canvas text-ink-secondary hover:bg-surface/60"
                      }`}
                    >
                      <span className="font-medium">{item.label}</span>
                      <span className="font-mono text-[11px] text-ink-muted">{item.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="font-serif text-xl font-semibold text-ink-primary">Çalışma Modu</h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                aria-pressed={mode === "standard"}
                onClick={() => setMode("standard")}
                className={`flex flex-col gap-1 rounded-archival border p-3 text-left transition-colors ${
                  mode === "standard"
                    ? "border-accent-crimson bg-surface text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary hover:bg-surface/60"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Compass className="h-4 w-4 text-accent-crimson" strokeWidth={1.5} aria-hidden="true" />
                  Standart Karma
                </span>
                <span className="text-xs text-ink-muted">Seçilen dönem ve tiplerden rastgele</span>
              </button>

              <button
                type="button"
                aria-pressed={mode === "weak_areas"}
                disabled={!isAuthenticated}
                onClick={() => setMode("weak_areas")}
                className={`flex flex-col gap-1 rounded-archival border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  mode === "weak_areas"
                    ? "border-accent-crimson bg-surface text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary hover:bg-surface/60"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
                  Zayıf Olduğum Dönemler
                </span>
                <span className="text-xs text-ink-muted">
                  {isAuthenticated ? "Başarısı %70 altı yüzyıllara odaklanır" : "Giriş gerektirir"}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={mode === "retry_wrong"}
                disabled={!isAuthenticated}
                onClick={() => setMode("retry_wrong")}
                className={`flex flex-col gap-1 rounded-archival border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  mode === "retry_wrong"
                    ? "border-accent-crimson bg-surface text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary hover:bg-surface/60"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <RotateCcw className="h-4 w-4 text-accent-navy" strokeWidth={1.5} aria-hidden="true" />
                  Yanlışları Tekrar Çöz
                </span>
                <span className="text-xs text-ink-muted">
                  {isAuthenticated ? "Son hatalı yanıtlarınızı getirir" : "Giriş gerektirir"}
                </span>
              </button>
            </div>
          </Card>
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <KeyRound className="h-4 w-4 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-ink-primary">
                Öğretmen Katılım Kodu
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Öğretmeninizin paylaştığı 6 haneli sınıf ödevi kodunu girerek doğrudan ödev sınavını
              başlatabilirsiniz. Kod girildiğinde yukarıdaki filtreler yerine ödev kapsamı
              kullanılır.
            </p>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-ink-primary">6 Haneli Kod</span>
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Örn: OSM453"
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 font-mono text-sm uppercase tracking-widest text-ink-primary"
              />
            </label>
          </Card>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-archival border border-accent-danger/40 bg-accent-danger/10 p-3 text-sm text-accent-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            className="w-full py-3 text-base"
            disabled={isStarting}
          >
            <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{isStarting ? "Sınav Hazırlanıyor..." : "Sınavı Başlat"}</span>
          </Button>
        </aside>
      </form>
    </div>
  );
}
