import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  CheckCircle2,
  Link2,
  MapPin,
  Send,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card } from "../../components/ui";
import { ApiError, mapApi, notebookApi, quizzesApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useToastStore } from "../../stores/toastStore";
import type {
  CauseEffectPairInput,
  FocusCoords,
  NotebookTargetType,
  QuizAnswerFeedbackResponse,
  QuizOptionPublic,
  QuizQuestionPublic,
  QuizSessionCompleteResponse,
  QuizSessionStartResponse,
} from "../../types/api";
import { QuizFeedbackMap } from "./QuizFeedbackMap";

export interface QuizSessionAnswerRecord {
  question: QuizQuestionPublic;
  feedback: QuizAnswerFeedbackResponse;
}

interface QuizSessionPageProps {
  session: QuizSessionStartResponse;
  onCompleted: (
    result: QuizSessionCompleteResponse,
    records: QuizSessionAnswerRecord[],
  ) => void;
  onExit: () => void;
}

const QUESTION_TYPE_LABELS: Record<QuizQuestionPublic["question_type"], string> = {
  mcq: "Çoktan Seçmeli",
  map_click: "Harita İşaretleme",
  chronology: "Kronoloji",
  cause_effect_match: "Neden–Sonuç",
};

const DIFFICULTY_LABELS: Record<QuizQuestionPublic["difficulty"], string> = {
  easy: "Kolay",
  medium: "Orta",
  hard: "Zor",
};

function isMultiPairCauseEffect(options: QuizOptionPublic[]): boolean {
  const hasCause = options.some((opt) => opt.pair_role === "cause");
  const hasEffect = options.some((opt) => opt.pair_role === "effect");
  return hasCause && hasEffect;
}

export function QuizSessionPage({ session, onCompleted, onExit }: QuizSessionPageProps) {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [clickedCoords, setClickedCoords] = useState<FocusCoords | null>(null);
  const [orderedOptionIds, setOrderedOptionIds] = useState<string[]>([]);
  const [activeCauseId, setActiveCauseId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<CauseEffectPairInput[]>([]);

  const [recordsByQuestionId, setRecordsByQuestionId] = useState<
    Record<string, QuizSessionAnswerRecord>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [savedNotebookIds, setSavedNotebookIds] = useState<Record<string, boolean>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const questionStartTimeRef = useRef<number>(Date.now());

  const currentQuestion = session.questions[currentIndex];
  const currentRecord = currentQuestion ? recordsByQuestionId[currentQuestion.id] : undefined;
  const feedback = currentRecord?.feedback ?? null;

  const isMultiPair = useMemo(
    () =>
      currentQuestion?.question_type === "cause_effect_match" &&
      isMultiPairCauseEffect(currentQuestion.options),
    [currentQuestion],
  );

  const causeOptions = useMemo(
    () =>
      isMultiPair && currentQuestion
        ? currentQuestion.options.filter((opt) => opt.pair_role === "cause")
        : [],
    [currentQuestion, isMultiPair],
  );

  const effectOptions = useMemo(
    () =>
      isMultiPair && currentQuestion
        ? currentQuestion.options.filter((opt) => opt.pair_role === "effect")
        : [],
    [currentQuestion, isMultiPair],
  );

  // Reset per-question interaction state whenever currentQuestion changes
  useEffect(() => {
    if (!currentQuestion) return;
    questionStartTimeRef.current = Date.now();
    setSelectedOptionId(null);
    setClickedCoords(null);
    setActiveCauseId(null);
    setMatchedPairs([]);
    setErrorMessage(null);

    if (currentQuestion.question_type === "chronology") {
      setOrderedOptionIds(currentQuestion.options.map((opt) => opt.id));
    } else {
      setOrderedOptionIds([]);
    }
  }, [currentQuestion]);

  // Keyboard shortcuts 1-4 for MCQ and single-choice cause_effect_match
  useEffect(() => {
    if (!currentQuestion || feedback) return;
    const supportsNumberKeys =
      currentQuestion.question_type === "mcq" ||
      (currentQuestion.question_type === "cause_effect_match" && !isMultiPair);

    if (!supportsNumberKeys) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      const index = Number(event.key) - 1;
      if (index >= 0 && index < 4 && index < currentQuestion.options.length) {
        setSelectedOptionId(currentQuestion.options[index].id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentQuestion, feedback, isMultiPair]);

  const mapYear = feedback ? feedback.focus_year : (currentQuestion?.year_from ?? 1453);

  const snapshotQuery = useQuery({
    queryKey: ["quiz-map-snapshot", mapYear],
    queryFn: ({ signal }) =>
      mapApi.getSnapshot({ year: mapYear, zoom: 5, includeRoutes: false, window: 15 }, signal),
    staleTime: 60_000,
  });

  const moveChronologyItem = (index: number, direction: -1 | 1) => {
    if (feedback) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= orderedOptionIds.length) return;
    setOrderedOptionIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleSelectEffectForCause = (effectId: string) => {
    if (feedback || !activeCauseId) return;
    setMatchedPairs((prev) => {
      const filtered = prev.filter(
        (pair) => pair.cause_option_id !== activeCauseId && pair.effect_option_id !== effectId,
      );
      return [...filtered, { cause_option_id: activeCauseId, effect_option_id: effectId }];
    });
    setActiveCauseId(null);
  };

  const clearPairForCause = (causeId: string) => {
    if (feedback) return;
    setMatchedPairs((prev) => prev.filter((pair) => pair.cause_option_id !== causeId));
  };

  const canSubmit = useMemo(() => {
    if (!currentQuestion || feedback || isSubmitting) return false;
    switch (currentQuestion.question_type) {
      case "mcq":
        return selectedOptionId !== null;
      case "map_click":
        return clickedCoords !== null;
      case "chronology":
        return orderedOptionIds.length === currentQuestion.options.length;
      case "cause_effect_match":
        return isMultiPair
          ? matchedPairs.length === causeOptions.length && causeOptions.length > 0
          : selectedOptionId !== null;
      default:
        return false;
    }
  }, [
    causeOptions.length,
    clickedCoords,
    currentQuestion,
    feedback,
    isMultiPair,
    isSubmitting,
    matchedPairs.length,
    orderedOptionIds.length,
    selectedOptionId,
  ]);

  const handleSubmitAnswer = useCallback(async () => {
    if (!currentQuestion || !canSubmit) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    const elapsedMs = Math.max(0, Date.now() - questionStartTimeRef.current);

    try {
      const payload =
        currentQuestion.question_type === "mcq"
          ? {
              question_id: currentQuestion.id,
              selected_option_id: selectedOptionId,
              response_time_ms: elapsedMs,
            }
          : currentQuestion.question_type === "map_click"
            ? {
                question_id: currentQuestion.id,
                clicked_lat: clickedCoords?.lat ?? null,
                clicked_lng: clickedCoords?.lng ?? null,
                response_time_ms: elapsedMs,
              }
            : currentQuestion.question_type === "chronology"
              ? {
                  question_id: currentQuestion.id,
                  ordered_option_ids: orderedOptionIds,
                  response_time_ms: elapsedMs,
                }
              : isMultiPair
                ? {
                    question_id: currentQuestion.id,
                    matched_pairs: matchedPairs,
                    response_time_ms: elapsedMs,
                  }
                : {
                    question_id: currentQuestion.id,
                    selected_option_id: selectedOptionId,
                    response_time_ms: elapsedMs,
                  };

      const answerFeedback = await quizzesApi.submitAnswer(session.session_id, payload);
      setRecordsByQuestionId((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          question: currentQuestion,
          feedback: answerFeedback,
        },
      }));
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Yanıt gönderilirken beklenmeyen bir hata oluştu.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [
    canSubmit,
    clickedCoords,
    currentQuestion,
    isMultiPair,
    matchedPairs,
    orderedOptionIds,
    selectedOptionId,
    session.session_id,
  ]);

  const handleNextOrComplete = async () => {
    if (currentIndex < session.questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    setIsCompleting(true);
    try {
      const result = await quizzesApi.completeSession(session.session_id);
      const orderedRecords = session.questions
        .map((q) => recordsByQuestionId[q.id])
        .filter((item): item is QuizSessionAnswerRecord => Boolean(item));
      onCompleted(result, orderedRecords);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Sınav tamamlanırken bir hata oluştu.");
      }
    } finally {
      setIsCompleting(false);
    }
  };

  const handleSaveToNotebook = async () => {
    if (!currentQuestion || !feedback || !user) return;
    const targetType: NotebookTargetType = currentQuestion.state_id
      ? "state"
      : currentQuestion.event_id
        ? "event"
        : "year";
    const targetId = currentQuestion.state_id ?? currentQuestion.event_id ?? null;

    try {
      await notebookApi.createItem({
        target_type: targetType,
        target_id: targetId,
        target_year: feedback.focus_year,
        title: `Sınav Notu (${feedback.focus_year})`,
        note_md: `**Soru:** ${currentQuestion.prompt_text}\n\n**Açıklama:** ${feedback.explanation ?? "Tarihsel kayıt."}`,
      });
      setSavedNotebookIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
      pushToast({
        title: "Çalışma Defterine eklendi",
        description: `${feedback.focus_year} yılı için soru notu kaydedildi.`,
        tone: "success",
      });
    } catch {
      pushToast({
        title: "Deftere eklenemedi",
        description: "Lütfen oturumunuzu kontrol edip tekrar deneyin.",
        tone: "error",
      });
    }
  };

  if (!currentQuestion) {
    return null;
  }

  const progressPercent = Math.round(((currentIndex + 1) / session.questions.length) * 100);
  const optionsById = new Map(currentQuestion.options.map((opt) => [opt.id, opt]));

  return (
    <div className="space-y-5">
      {/* Üst İlerleme Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brass">{QUESTION_TYPE_LABELS[currentQuestion.question_type]}</Badge>
            <Badge variant="neutral">{DIFFICULTY_LABELS[currentQuestion.difficulty]}</Badge>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {currentQuestion.year_from === currentQuestion.year_to
                ? currentQuestion.year_from
                : `${currentQuestion.year_from}–${currentQuestion.year_to}`}
            </span>
            {session.assignment_title ? (
              <Badge variant="navy">{session.assignment_title}</Badge>
            ) : null}
          </div>
          <p className="font-mono text-xs tabular-nums text-ink-secondary">
            Soru {currentIndex + 1} / {session.questions.length}
          </p>
        </div>

        <Button type="button" variant="ghost" size="sm" onClick={onExit}>
          Sınavdan Çık
        </Button>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-accent-brass transition-all duration-normal"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sol Kolon: Soru ve Etkileşim */}
        <div className="space-y-4 lg:col-span-7">
          <Card className="space-y-5 p-5">
            <h1 className="font-serif text-2xl font-semibold leading-snug text-ink-primary">
              {currentQuestion.prompt_text}
            </h1>

            {/* 1. MCQ veya Tekli Cause-Effect */}
            {currentQuestion.question_type === "mcq" ||
            (currentQuestion.question_type === "cause_effect_match" && !isMultiPair) ? (
              <div className="space-y-2.5" role="radiogroup" aria-label="Soru şıkları">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedOptionId === opt.id;
                  const isCorrectOpt = feedback?.correct_option_ids.includes(opt.id) ?? false;
                  const isWrongSelection = Boolean(feedback && isSelected && !feedback.is_correct);

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setSelectedOptionId(opt.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-archival border px-4 py-3 text-left text-sm transition-colors duration-fast ${
                        feedback
                          ? isCorrectOpt
                            ? "border-accent-olive bg-accent-olive/10 text-ink-primary"
                            : isWrongSelection
                              ? "border-accent-danger bg-accent-danger/10 text-ink-primary"
                              : "border-hairline bg-canvas text-ink-secondary opacity-75"
                          : isSelected
                            ? "border-accent-crimson bg-surface text-ink-primary"
                            : "border-hairline bg-canvas text-ink-primary hover:bg-surface/60"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-archival border border-hairline bg-elevated font-mono text-xs tabular-nums text-ink-secondary">
                          {idx + 1}
                        </span>
                        <span>{opt.option_text}</span>
                      </span>
                      {feedback && isCorrectOpt ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-accent-olive"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : null}
                      {feedback && isWrongSelection ? (
                        <XCircle
                          className="h-4 w-4 shrink-0 text-accent-danger"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* 2. Map Click */}
            {currentQuestion.question_type === "map_click" ? (
              <div className="rounded-archival border border-hairline bg-surface/60 p-4 text-sm text-ink-secondary">
                <div className="flex items-center gap-2 font-medium text-ink-primary">
                  <MapPin className="h-4 w-4 text-accent-crimson" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {clickedCoords
                      ? `Seçili Koordinat: ${clickedCoords.lat.toFixed(3)}°, ${clickedCoords.lng.toFixed(3)}°`
                      : "Sağdaki harita üzerinde hedef noktayı işaretleyin."}
                  </span>
                </div>
              </div>
            ) : null}

            {/* 3. Chronology */}
            {currentQuestion.question_type === "chronology" ? (
              <div className="space-y-2">
                <p className="text-xs text-ink-muted">
                  Olayları en eski tarihten en yeni tarihe doğru yukarı/aşağı butonlarıyla sıralayın.
                </p>
                <ol className="space-y-2">
                  {orderedOptionIds.map((optId, idx) => {
                    const opt = optionsById.get(optId);
                    if (!opt) return null;
                    return (
                      <li
                        key={opt.id}
                        className="flex items-center justify-between gap-3 rounded-archival border border-hairline bg-canvas px-3 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-archival border border-hairline bg-surface font-mono text-xs tabular-nums text-ink-secondary">
                            {idx + 1}
                          </span>
                          <span className="text-ink-primary">{opt.option_text}</span>
                        </div>
                        {!feedback ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`${opt.option_text} öğesini yukarı taşı`}
                              disabled={idx === 0}
                              onClick={() => moveChronologyItem(idx, -1)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-archival border border-hairline bg-elevated text-ink-secondary hover:bg-surface disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${opt.option_text} öğesini aşağı taşı`}
                              disabled={idx === orderedOptionIds.length - 1}
                              onClick={() => moveChronologyItem(idx, 1)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-archival border border-hairline bg-elevated text-ink-secondary hover:bg-surface disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}

            {/* 4. Multi-pair Cause-Effect Match */}
            {currentQuestion.question_type === "cause_effect_match" && isMultiPair ? (
              <div className="space-y-3">
                <p className="text-xs text-ink-muted">
                  Önce soldan bir neden seçin, ardından sağdan eşleşen sonucuna tıklayın.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Nedenler
                    </span>
                    {causeOptions.map((cause, idx) => {
                      const pair = matchedPairs.find((p) => p.cause_option_id === cause.id);
                      const isActive = activeCauseId === cause.id;
                      return (
                        <div key={cause.id} className="space-y-1">
                          <button
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => setActiveCauseId(isActive ? null : cause.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-archival border px-3 py-2 text-left text-sm transition-colors ${
                              isActive
                                ? "border-accent-crimson bg-surface text-ink-primary"
                                : pair
                                  ? "border-accent-brass bg-surface/70 text-ink-primary"
                                  : "border-hairline bg-canvas text-ink-primary hover:bg-surface/50"
                            }`}
                          >
                            <span>
                              <span className="mr-1.5 font-mono text-xs text-ink-muted">
                                N{idx + 1}.
                              </span>
                              {cause.option_text}
                            </span>
                            {pair ? (
                              <Link2
                                className="h-3.5 w-3.5 shrink-0 text-accent-brass"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                          {pair && !feedback ? (
                            <button
                              type="button"
                              onClick={() => clearPairForCause(cause.id)}
                              className="text-[11px] text-accent-navy hover:underline"
                            >
                              Eşleştirmeyi kaldır
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Sonuçlar
                    </span>
                    {effectOptions.map((effect) => {
                      const pairedIndex = matchedPairs.findIndex(
                        (p) => p.effect_option_id === effect.id,
                      );
                      const pairedCauseIdx =
                        pairedIndex >= 0
                          ? causeOptions.findIndex(
                              (c) => c.id === matchedPairs[pairedIndex].cause_option_id,
                            )
                          : -1;

                      return (
                        <button
                          key={effect.id}
                          type="button"
                          disabled={Boolean(feedback) || !activeCauseId}
                          onClick={() => handleSelectEffectForCause(effect.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-archival border px-3 py-2 text-left text-sm transition-colors disabled:cursor-default ${
                            pairedCauseIdx >= 0
                              ? "border-accent-brass bg-surface/70 text-ink-primary"
                              : activeCauseId
                                ? "border-accent-navy/60 bg-canvas text-ink-primary hover:bg-surface"
                                : "border-hairline bg-canvas text-ink-secondary"
                          }`}
                        >
                          <span>{effect.option_text}</span>
                          {pairedCauseIdx >= 0 ? (
                            <Badge variant="brass">N{pairedCauseIdx + 1}</Badge>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-archival border border-accent-danger/40 bg-accent-danger/10 p-3 text-sm text-accent-danger"
              >
                {errorMessage}
              </div>
            ) : null}

            {!feedback ? (
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canSubmit}
                  onClick={() => void handleSubmitAnswer()}
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>{isSubmitting ? "Değerlendiriliyor..." : "Yanıtı Gönder"}</span>
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Anlık Geri Bildirim Kartı */}
          {feedback ? (
            <Card
              role="status"
              className={`space-y-3 border p-5 ${
                feedback.is_correct
                  ? "border-accent-olive bg-accent-olive/10"
                  : "border-accent-danger bg-accent-danger/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {feedback.is_correct ? (
                    <CheckCircle2
                      className="h-5 w-5 text-accent-olive"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-5 w-5 text-accent-danger"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                  <h2 className="font-serif text-xl font-semibold text-ink-primary">
                    {feedback.is_correct ? "Doğru Yanıt" : "Yanlış Yanıt"}
                  </h2>
                </div>

                {feedback.distance_km !== null ? (
                  <Badge variant={feedback.is_correct ? "olive" : "crimson"}>
                    Mesafe: {feedback.distance_km.toFixed(1)} km (Tolerans:{" "}
                    {feedback.tolerance_km ?? 150} km)
                  </Badge>
                ) : null}
              </div>

              {feedback.option_feedback ? (
                <p className="text-sm font-medium text-ink-primary">{feedback.option_feedback}</p>
              ) : null}

              {feedback.explanation ? (
                <p className="text-sm leading-relaxed text-ink-secondary">{feedback.explanation}</p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {user ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={Boolean(savedNotebookIds[currentQuestion.id])}
                    onClick={() => void handleSaveToNotebook()}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {savedNotebookIds[currentQuestion.id]
                        ? "Deftere Kaydedildi"
                        : "Çalışma Defterine Ekle"}
                    </span>
                  </Button>
                ) : (
                  <span className="text-xs text-ink-muted">
                    Not eklemek için giriş yapabilirsiniz.
                  </span>
                )}

                <Button
                  type="button"
                  variant="primary"
                  disabled={isCompleting}
                  onClick={() => void handleNextOrComplete()}
                >
                  <span>
                    {currentIndex < session.questions.length - 1
                      ? "Sonraki Soru"
                      : isCompleting
                        ? "Sonuçlar Hesaplanıyor..."
                        : "Sınavı Tamamla"}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Sağ Kolon: Canlı Harita Geri Bildirimi */}
        <div className="lg:col-span-5">
          <QuizFeedbackMap
            snapshot={snapshotQuery.data ?? null}
            interactiveClick={currentQuestion.question_type === "map_click" && !feedback}
            selectedCoords={clickedCoords}
            onSelectCoords={setClickedCoords}
            feedback={feedback}
            focusYear={mapYear}
          />
        </div>
      </div>
    </div>
  );
}
