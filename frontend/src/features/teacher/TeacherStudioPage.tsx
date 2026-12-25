import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  ClipboardList,
  Copy,
  Download,
  FilePlus2,
  ListChecks,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  Tabs,
  type TabItem,
} from "../../components/ui";
import { ApiError, teacherApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type {
  QuestionDifficulty,
  QuestionStatus,
  QuestionType,
  TeacherAssignmentReportResponse,
  TeacherAssignmentResponse,
  TeacherOptionCreatePayload,
  TeacherQuestionResponse,
} from "../../types/api";
import { CoordinatePickerMap } from "./CoordinatePickerMap";

interface DraftOption {
  option_text: string;
  is_correct: boolean;
  feedback_text: string;
}

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Çoktan Seçmeli",
  map_click: "Harita Üzerinde Konum",
  chronology: "Kronoloji Sıralama",
  cause_effect_match: "Neden-Sonuç Eşleştirme",
};

const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  easy: "Kolay",
  medium: "Orta",
  hard: "Zor",
};

const STATUS_BADGE: Record<
  QuestionStatus,
  { label: string; variant: "brass" | "olive" | "crimson" }
> = {
  pending: { label: "Beklemede", variant: "brass" },
  approved: { label: "Onaylandı", variant: "olive" },
  rejected: { label: "Reddedildi", variant: "crimson" },
};

function createEmptyOptions(): DraftOption[] {
  return [
    { option_text: "", is_correct: true, feedback_text: "" },
    { option_text: "", is_correct: false, feedback_text: "" },
  ];
}

export function TeacherStudioPage() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [activeTab, setActiveTab] = useState<string>("propose");

  // 13.1.1 Question proposal form state
  const [promptText, setPromptText] = useState("");
  const [questionType, setQuestionType] = useState<QuestionType>("mcq");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("medium");
  const [yearFrom, setYearFrom] = useState<number>(1453);
  const [yearTo, setYearTo] = useState<number>(1566);
  const [explanation, setExplanation] = useState("");
  const [targetLat, setTargetLat] = useState<number | null>(41.0082);
  const [targetLng, setTargetLng] = useState<number | null>(28.9784);
  const [toleranceKm, setToleranceKm] = useState<number>(150);
  const [options, setOptions] = useState<DraftOption[]>(createEmptyOptions);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  // 13.1.2 Proposed questions list state
  const [questions, setQuestions] = useState<TeacherQuestionResponse[]>([]);
  const [questionStatusFilter, setQuestionStatusFilter] = useState<QuestionStatus | "all">("all");
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // 13.1.3 Classroom assignments & reports state
  const [assignments, setAssignments] = useState<TeacherAssignmentResponse[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentYearFrom, setAssignmentYearFrom] = useState<string>("");
  const [assignmentYearTo, setAssignmentYearTo] = useState<string>("");
  const [creatingAssignment, setCreatingAssignment] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<TeacherAssignmentReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [exportingCsvId, setExportingCsvId] = useState<string | null>(null);

  const loadQuestions = useCallback(
    async (statusFilter: QuestionStatus | "all") => {
      setLoadingQuestions(true);
      try {
        const res = await teacherApi.listQuestions(
          statusFilter === "all" ? undefined : statusFilter,
        );
        setQuestions(res.items);
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : "Önerilen sorular yüklenemedi.";
        pushToast({ title: "Yükleme Hatası", description: message, tone: "error" });
      } finally {
        setLoadingQuestions(false);
      }
    },
    [pushToast],
  );

  const loadAssignments = useCallback(async () => {
    setLoadingAssignments(true);
    try {
      const res = await teacherApi.listAssignments();
      setAssignments(res.items);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Sınıf ödevleri yüklenemedi.";
      pushToast({ title: "Yükleme Hatası", description: message, tone: "error" });
    } finally {
      setLoadingAssignments(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (activeTab === "questions") {
      void loadQuestions(questionStatusFilter);
    } else if (activeTab === "assignments") {
      void loadAssignments();
    }
  }, [activeTab, questionStatusFilter, loadQuestions, loadAssignments]);

  const handleAddOption = () => {
    setOptions((prev) => [
      ...prev,
      { option_text: "", is_correct: false, feedback_text: "" },
    ]);
  };

  const handleRemoveOption = (index: number) => {
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOptionChange = (
    index: number,
    patch: Partial<DraftOption>,
  ) => {
    setOptions((prev) =>
      prev.map((opt, idx) => (idx === index ? { ...opt, ...patch } : opt)),
    );
  };

  const handleMarkCorrect = (index: number) => {
    setOptions((prev) =>
      prev.map((opt, idx) => ({ ...opt, is_correct: idx === index })),
    );
  };

  const validateQuestionForm = (): string | null => {
    if (promptText.trim().length < 5) {
      return "Soru metni en az 5 karakter olmalıdır.";
    }
    if (yearTo < yearFrom) {
      return "Bitiş yılı başlangıç yılından küçük olamaz.";
    }
    if (questionType === "map_click") {
      if (targetLat === null || targetLng === null) {
        return "Harita tıklama sorularında haritadan hedef koordinat seçmelisiniz.";
      }
      if (toleranceKm <= 0 || toleranceKm > 2000) {
        return "Tolerans yarıçapı 1 ile 2000 km arasında olmalıdır.";
      }
      return null;
    }

    const filledOptions = options.filter((o) => o.option_text.trim().length > 0);
    if (filledOptions.length < 2) {
      return "En az 2 dolu seçenek girmelisiniz.";
    }
    if (questionType === "mcq" && !filledOptions.some((o) => o.is_correct)) {
      return "Çoktan seçmeli sorularda en az bir doğru seçenek işaretlenmelidir.";
    }
    return null;
  };

  const handleSubmitQuestion = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = validateQuestionForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    setSubmittingQuestion(true);

    try {
      const serializedOptions: TeacherOptionCreatePayload[] =
        questionType === "map_click"
          ? []
          : options
              .filter((o) => o.option_text.trim().length > 0)
              .map((o, idx) => ({
                option_text: o.option_text.trim(),
                sort_order: idx + 1,
                is_correct: questionType === "mcq" ? o.is_correct : true,
                feedback_text: o.feedback_text.trim() || null,
                metadata_json:
                  questionType === "cause_effect_match"
                    ? {
                        pair_role: idx % 2 === 0 ? "cause" : "effect",
                        pair_key: `pair-${Math.floor(idx / 2) + 1}`,
                      }
                    : null,
              }));

      await teacherApi.proposeQuestion({
        prompt_text: promptText.trim(),
        question_type: questionType,
        year_from: yearFrom,
        year_to: yearTo,
        difficulty,
        explanation: explanation.trim() || null,
        target_lat: questionType === "map_click" ? targetLat : null,
        target_lng: questionType === "map_click" ? targetLng : null,
        tolerance_km: questionType === "map_click" ? toleranceKm : null,
        options: serializedOptions,
      });

      pushToast({
        title: "Soru Önerildi",
        description: "Sorunuz yönetici onay kuyruğuna eklendi.",
        tone: "success",
      });
      setPromptText("");
      setExplanation("");
      setOptions(createEmptyOptions());
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Soru gönderilirken bir hata oluştu.";
      setFormError(message);
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleCreateAssignment = async (event: FormEvent) => {
    event.preventDefault();
    if (assignmentTitle.trim().length < 3) {
      pushToast({
        title: "Eksik Bilgi",
        description: "Ödev başlığı en az 3 karakter olmalıdır.",
        tone: "error",
      });
      return;
    }

    setCreatingAssignment(true);
    try {
      const filterJson: Record<string, unknown> = {};
      if (assignmentYearFrom.trim()) filterJson.year_from = Number(assignmentYearFrom);
      if (assignmentYearTo.trim()) filterJson.year_to = Number(assignmentYearTo);

      const created = await teacherApi.createAssignment({
        title: assignmentTitle.trim(),
        filter_json: Object.keys(filterJson).length > 0 ? filterJson : null,
      });
      setAssignments((prev) => [created, ...prev]);
      setAssignmentTitle("");
      setAssignmentYearFrom("");
      setAssignmentYearTo("");
      pushToast({
        title: "Sınıf Ödevi Oluşturuldu",
        description: `Katılım kodu: ${created.join_code}`,
        tone: "success",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Sınıf ödevi oluşturulamadı.";
      pushToast({ title: "Hata", description: message, tone: "error" });
    } finally {
      setCreatingAssignment(false);
    }
  };

  const handleCopyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
      pushToast({
        title: "Kod Kopyalandı",
        description: `${code} panoya kopyalandı.`,
        tone: "info",
      });
    } catch {
      pushToast({
        title: "Kopyalama Başarısız",
        description: "Lütfen katılım kodunu manuel olarak kopyalayın.",
        tone: "error",
      });
    }
  };

  const handleViewReport = async (assignmentId: string) => {
    setLoadingReport(true);
    try {
      const report = await teacherApi.getAssignmentReport(assignmentId);
      setSelectedReport(report);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Ödev raporu yüklenemedi.";
      pushToast({ title: "Rapor Hatası", description: message, tone: "error" });
    } finally {
      setLoadingReport(false);
    }
  };

  const handleExportCsv = async (assignmentId: string) => {
    setExportingCsvId(assignmentId);
    try {
      const { blob, filename } = await teacherApi.exportAssignmentCsv(assignmentId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      pushToast({
        title: "CSV İndirildi",
        description: `${filename} başarıyla indirildi.`,
        tone: "success",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "CSV raporu indirilemedi.";
      pushToast({ title: "İndirme Hatası", description: message, tone: "error" });
    } finally {
      setExportingCsvId(null);
    }
  };

  const tabItems: TabItem[] = [
    {
      id: "propose",
      label: "Soru Öner",
      icon: <FilePlus2 className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: "questions",
      label: "Önerilen Sorular",
      icon: <ListChecks className="h-4 w-4" strokeWidth={1.5} />,
      badge: questions.length > 0 ? questions.length : undefined,
    },
    {
      id: "assignments",
      label: "Sınıf Ödevleri & Raporlar",
      icon: <ClipboardList className="h-4 w-4" strokeWidth={1.5} />,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-brass">
            Öğretmen Atölyesi
          </p>
          <h1 className="font-serif text-3xl font-semibold text-ink-primary">
            Soru Üretimi ve Sınıf Yönetimi
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            4 farklı tipte soru önerin, yönetici onay durumlarını izleyin ve katılım kodlu sınıf ödevleri oluşturun.
          </p>
        </div>
      </header>

      <Tabs
        items={tabItems}
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Öğretmen atölyesi sekmeleri"
      />

      {activeTab === "propose" ? (
        <Card>
          <CardHeader>
            <CardTitle>Yeni Soru Öner</CardTitle>
            <CardDescription>
              Önerilen sorular yönetici onayından sonra quiz havuzuna dahil edilir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitQuestion} className="space-y-5" noValidate>
              <div className="grid gap-4 md:grid-cols-3">
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium text-ink-primary">Soru Tipi</span>
                  <select
                    aria-label="Soru Tipi"
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                    className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((type) => (
                      <option key={type} value={type}>
                        {QUESTION_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-sm">
                  <span className="font-medium text-ink-primary">Zorluk</span>
                  <select
                    aria-label="Zorluk"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                    className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                  >
                    {(Object.keys(DIFFICULTY_LABELS) as QuestionDifficulty[]).map((diff) => (
                      <option key={diff} value={diff}>
                        {DIFFICULTY_LABELS[diff]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium text-ink-primary">Başlangıç Yılı</span>
                    <input
                      type="number"
                      min={1000}
                      max={2100}
                      value={yearFrom}
                      onChange={(e) => setYearFrom(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm text-ink-primary tabular-nums focus:border-accent-brass focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium text-ink-primary">Bitiş Yılı</span>
                    <input
                      type="number"
                      min={1000}
                      max={2100}
                      value={yearTo}
                      onChange={(e) => setYearTo(Number(e.target.value))}
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 font-mono text-sm text-ink-primary tabular-nums focus:border-accent-brass focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-ink-primary">Soru Metni</span>
                <textarea
                  rows={3}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Örn: 1453 yılında İstanbul'un fethi sırasında Bizans surlarını aşmak için kullanılan topların döküldüğü merkez neresidir?"
                  className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                />
              </label>

              {questionType === "map_click" ? (
                <div className="space-y-4 rounded-archival border border-hairline bg-surface/60 p-4">
                  <CoordinatePickerMap
                    lat={targetLat}
                    lng={targetLng}
                    toleranceKm={toleranceKm}
                    onChange={(lat, lng) => {
                      setTargetLat(lat);
                      setTargetLng(lng);
                    }}
                  />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">Enlem (Lat)</span>
                      <input
                        type="number"
                        step="0.0001"
                        value={targetLat ?? ""}
                        onChange={(e) =>
                          setTargetLat(e.target.value === "" ? null : Number(e.target.value))
                        }
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">Boylam (Lng)</span>
                      <input
                        type="number"
                        step="0.0001"
                        value={targetLng ?? ""}
                        onChange={(e) =>
                          setTargetLng(e.target.value === "" ? null : Number(e.target.value))
                        }
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">Tolerans (km)</span>
                      <input
                        type="number"
                        min={1}
                        max={2000}
                        value={toleranceKm}
                        onChange={(e) => setToleranceKm(Number(e.target.value))}
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-archival border border-hairline bg-surface/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink-primary">
                      {questionType === "chronology"
                        ? "Kronolojik Sıralı Öğeler (İlkten Sona)"
                        : questionType === "cause_effect_match"
                          ? "Neden & Sonuç Eşleştirme Öğeleri (Çiftler Halinde)"
                          : "Seçenekler"}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus className="h-3.5 w-3.5" strokeWidth={1.5} />}
                      onClick={handleAddOption}
                    >
                      Seçenek Ekle
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {options.map((opt, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-2 rounded-archival border border-hairline bg-elevated p-2.5"
                      >
                        <span className="w-6 text-center font-mono text-xs text-ink-muted tabular-nums">
                          #{idx + 1}
                        </span>
                        {questionType === "mcq" ? (
                          <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                            <input
                              type="radio"
                              name="mcq-correct"
                              checked={opt.is_correct}
                              onChange={() => handleMarkCorrect(idx)}
                            />
                            Doğru
                          </label>
                        ) : null}
                        <input
                          type="text"
                          value={opt.option_text}
                          onChange={(e) =>
                            handleOptionChange(idx, { option_text: e.target.value })
                          }
                          placeholder={
                            questionType === "cause_effect_match"
                              ? idx % 2 === 0
                                ? "Neden ifadesi..."
                                : "Sonuç ifadesi..."
                              : `Seçenek ${idx + 1}`
                          }
                          className="min-w-[200px] flex-1 rounded-archival border border-hairline bg-canvas px-2.5 py-1.5 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                        />
                        <input
                          type="text"
                          value={opt.feedback_text}
                          onChange={(e) =>
                            handleOptionChange(idx, { feedback_text: e.target.value })
                          }
                          placeholder="Geri bildirim (opsiyonel)"
                          className="w-48 rounded-archival border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink-secondary focus:border-accent-brass focus:outline-none"
                        />
                        {options.length > 2 ? (
                          <button
                            type="button"
                            aria-label={`Seçenek ${idx + 1} sil`}
                            onClick={() => handleRemoveOption(idx)}
                            className="rounded-archival p-1.5 text-ink-muted hover:bg-surface hover:text-semantic-error"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-ink-primary">Tarihsel Açıklama (Opsiyonel)</span>
                <textarea
                  rows={2}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Öğrenci soruyu yanıtladıktan sonra gösterilecek tarihsel bağlam..."
                  className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                />
              </label>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-archival border border-semantic-error/30 bg-semantic-error/10 px-3 py-2 text-sm text-semantic-error"
                >
                  {formError}
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button type="submit" isLoading={submittingQuestion}>
                  Soruyu Onaya Gönder
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "questions" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "Tümü" },
                { id: "pending", label: "Beklemede" },
                { id: "approved", label: "Onaylandı" },
                { id: "rejected", label: "Reddedildi" },
              ] as const
            ).map((filter) => (
              <Button
                key={filter.id}
                size="sm"
                variant={questionStatusFilter === filter.id ? "primary" : "secondary"}
                onClick={() => setQuestionStatusFilter(filter.id)}
              >
                {filter.label}
              </Button>
            ))}
          </div>

          {loadingQuestions ? (
            <div className="space-y-3">
              <Skeleton variant="block" className="h-28" />
              <Skeleton variant="block" className="h-28" />
            </div>
          ) : questions.length === 0 ? (
            <EmptyState
              title="Henüz önerilen soru yok"
              description="Soru Öner sekmesinden ilk tarihsel sorunuzu oluşturabilirsiniz."
            />
          ) : (
            <div className="space-y-3">
              {questions.map((q) => {
                const statusInfo = STATUS_BADGE[q.status];
                return (
                  <Card key={q.id}>
                    <CardContent className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                          <Badge variant="neutral">
                            {QUESTION_TYPE_LABELS[q.question_type]}
                          </Badge>
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            {q.year_from} – {q.year_to}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-ink-muted">
                          {new Date(q.created_at).toLocaleDateString("tr-TR")}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-ink-primary">{q.prompt_text}</p>
                      {q.review_note ? (
                        <div className="rounded-archival border border-hairline bg-surface px-3 py-2 text-xs text-ink-secondary">
                          <span className="font-semibold text-ink-primary">Yönetici Notu: </span>
                          {q.review_note}
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "assignments" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle>Yeni Sınıf Ödevi</CardTitle>
                <CardDescription>
                  Öğrencilerin `/quiz` ekranında gireceği 6 haneli benzersiz katılım kodu üretir.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateAssignment} className="space-y-3">
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-ink-primary">Ödev Başlığı</span>
                    <input
                      type="text"
                      value={assignmentTitle}
                      onChange={(e) => setAssignmentTitle(e.target.value)}
                      placeholder="Örn: 11. Sınıf Osmanlı Yükselme Dönemi"
                      className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">Yıl Filtresi (Başlangıç)</span>
                      <input
                        type="number"
                        value={assignmentYearFrom}
                        onChange={(e) => setAssignmentYearFrom(e.target.value)}
                        placeholder="1300"
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">Yıl Filtresi (Bitiş)</span>
                      <input
                        type="number"
                        value={assignmentYearTo}
                        onChange={(e) => setAssignmentYearTo(e.target.value)}
                        placeholder="1600"
                        className="w-full rounded-archival border border-hairline bg-elevated px-2.5 py-1.5 font-mono text-sm tabular-nums"
                      />
                    </label>
                  </div>
                  <Button type="submit" isLoading={creatingAssignment} className="w-full">
                    Ödev ve Katılım Kodu Oluştur
                  </Button>
                </form>
              </CardContent>
            </Card>

            {loadingAssignments ? (
              <Skeleton variant="block" className="h-40" />
            ) : assignments.length === 0 ? (
              <EmptyState
                title="Henüz sınıf ödevi yok"
                description="Yukarıdaki formdan ilk sınıf ödevinizi oluşturabilirsiniz."
              />
            ) : (
              <div className="space-y-2.5">
                {assignments.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-ink-primary">{item.title}</h3>
                          <p className="mt-0.5 font-mono text-xs text-ink-muted">
                            {new Date(item.created_at).toLocaleDateString("tr-TR")}
                          </p>
                        </div>
                        <Badge variant={item.is_active ? "olive" : "neutral"}>
                          {item.is_active ? "Aktif" : "Pasif"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-archival border border-hairline bg-surface px-3 py-2">
                        <span className="font-mono text-base font-semibold tracking-widest text-accent-crimson tabular-nums">
                          {item.join_code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            leftIcon={
                              copiedCode === item.join_code ? (
                                <Check className="h-3.5 w-3.5 text-accent-olive" strokeWidth={1.5} />
                              ) : (
                                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                              )
                            }
                            onClick={() => void handleCopyJoinCode(item.join_code)}
                          >
                            {copiedCode === item.join_code ? "Kopyalandı" : "Kodu Kopyala"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleViewReport(item.id)}
                          >
                            Rapor
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {loadingReport ? (
              <Skeleton variant="block" className="h-80" />
            ) : selectedReport ? (
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{selectedReport.title}</CardTitle>
                    <CardDescription>
                      Katılım Kodu:{" "}
                      <span className="font-mono font-semibold text-ink-primary">
                        {selectedReport.join_code}
                      </span>
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    isLoading={exportingCsvId === selectedReport.assignment_id}
                    leftIcon={<Download className="h-4 w-4" strokeWidth={1.5} />}
                    onClick={() => void handleExportCsv(selectedReport.assignment_id)}
                  >
                    CSV İndir
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-archival border border-hairline bg-surface p-3">
                      <p className="text-xs text-ink-secondary">Toplam Katılım</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-ink-primary tabular-nums">
                        {selectedReport.total_attempts}
                      </p>
                    </div>
                    <div className="rounded-archival border border-hairline bg-surface p-3">
                      <p className="text-xs text-ink-secondary">Tamamlanan</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-ink-primary tabular-nums">
                        {selectedReport.completed_attempts}
                      </p>
                    </div>
                    <div className="rounded-archival border border-hairline bg-surface p-3">
                      <p className="text-xs text-ink-secondary">Ort. Başarı</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-accent-olive tabular-nums">
                        %{selectedReport.average_score_percent.toFixed(1)}
                      </p>
                    </div>
                    <div className="rounded-archival border border-hairline bg-surface p-3">
                      <p className="text-xs text-ink-secondary">Ort. Süre</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-ink-primary tabular-nums">
                        {selectedReport.average_duration_seconds !== null
                          ? `${Math.round(selectedReport.average_duration_seconds)} sn`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {selectedReport.attempts.length === 0 ? (
                    <EmptyState
                      title="Henüz öğrenci yanıtı yok"
                      description="Öğrenciler katılım kodunu kullanarak oturumu tamamladığında sonuçlar burada görünecektir."
                    />
                  ) : (
                    <div className="overflow-x-auto rounded-archival border border-hairline">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-hairline bg-surface text-xs uppercase text-ink-secondary">
                          <tr>
                            <th className="px-3 py-2.5">Öğrenci</th>
                            <th className="px-3 py-2.5">Doğru / Toplam</th>
                            <th className="px-3 py-2.5">Puan</th>
                            <th className="px-3 py-2.5">Süre</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline">
                          {selectedReport.attempts.map((row) => (
                            <tr key={row.session_id} className="hover:bg-surface/40">
                              <td className="px-3 py-2.5">
                                <div className="font-medium text-ink-primary">
                                  {row.student_name}
                                </div>
                                {row.student_email ? (
                                  <div className="text-xs text-ink-muted">{row.student_email}</div>
                                ) : null}
                              </td>
                              <td className="px-3 py-2.5 font-mono tabular-nums">
                                {row.correct_count} / {row.total_questions}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-medium tabular-nums">
                                %{row.score_percent.toFixed(1)}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-ink-secondary tabular-nums">
                                {row.duration_seconds !== null ? `${row.duration_seconds} sn` : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                title="Ödev Raporu Seçin"
                description="Sol listeden bir ödevin Rapor butonuna tıklayarak öğrenci başarı tablosunu ve CSV çıktısını görüntüleyebilirsiniz."
              />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default TeacherStudioPage;
