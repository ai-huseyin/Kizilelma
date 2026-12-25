import { useMemo, useState } from "react";
import {
  Award,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  RotateCcw,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card } from "../../components/ui";
import { notebookApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useToastStore } from "../../stores/toastStore";
import type { NotebookTargetType, QuizSessionCompleteResponse } from "../../types/api";
import type { QuizSessionAnswerRecord } from "./QuizSessionPage";

interface QuizResultPageProps {
  result: QuizSessionCompleteResponse;
  records: QuizSessionAnswerRecord[];
  onRetryWrong: () => void;
  onRestartSetup: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function QuizResultPage({
  result,
  records,
  onRetryWrong,
  onRestartSetup,
}: QuizResultPageProps) {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const centuryBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; total: number; correct: number }>();
    for (const rec of records) {
      const start = Math.floor(rec.question.year_from / 100) * 100;
      const label = `${start}–${start + 99}`;
      const existing = map.get(label) ?? { label, total: 0, correct: 0 };
      existing.total += 1;
      if (rec.feedback.is_correct) {
        existing.correct += 1;
      }
      map.set(label, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [records]);

  const wrongRecords = useMemo(
    () => records.filter((rec) => !rec.feedback.is_correct),
    [records],
  );

  const handleSaveWrongToNotebook = async (record: QuizSessionAnswerRecord) => {
    if (!user) return;
    setSavingId(record.question.id);
    const targetType: NotebookTargetType = record.question.state_id
      ? "state"
      : record.question.event_id
        ? "event"
        : "year";
    const targetId = record.question.state_id ?? record.question.event_id ?? null;

    try {
      await notebookApi.createItem({
        target_type: targetType,
        target_id: targetId,
        target_year: record.feedback.focus_year,
        title: `Tekrar Notu (${record.feedback.focus_year})`,
        note_md: `**Soru:** ${record.question.prompt_text}\n\n**Doğru Bağlam:** ${record.feedback.explanation ?? "Tarihsel açıklama."}`,
      });
      setSavedIds((prev) => ({ ...prev, [record.question.id]: true }));
      pushToast({
        title: "Çalışma Defterine aktarıldı",
        description: "Yanlış yanıtlanan soru tekrar listesine eklendi.",
        tone: "success",
      });
    } catch {
      pushToast({
        title: "Aktarım başarısız",
        description: "Not defterine kaydedilirken bir hata oluştu.",
        tone: "error",
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-accent-brass">
            <Award className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Değerlendirme Özeti</span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-ink-primary">Sınav Tamamlandı</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user && wrongRecords.length > 0 ? (
            <Button type="button" variant="primary" onClick={onRetryWrong}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Yanlışları Tekrar Çöz</span>
            </Button>
          ) : null}
          <Button type="button" variant="secondary" onClick={onRestartSetup}>
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Yeni Sınav Kur</span>
          </Button>
        </div>
      </header>

      {/* Özet Metrikler */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="space-y-1 p-5">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Başarı Skoru
          </span>
          <p className="font-mono text-3xl font-semibold tabular-nums text-accent-crimson">
            %{result.score_percent.toFixed(0)}
          </p>
        </Card>

        <Card className="space-y-1 p-5">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Doğru / Toplam
          </span>
          <p className="flex items-center gap-2 font-mono text-3xl font-semibold tabular-nums text-ink-primary">
            <CheckCircle2 className="h-6 w-6 text-accent-olive" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {result.correct_count} / {result.total_questions}
            </span>
          </p>
        </Card>

        <Card className="space-y-1 p-5">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Toplam Süre
          </span>
          <p className="flex items-center gap-2 font-mono text-3xl font-semibold tabular-nums text-ink-primary">
            <Clock className="h-6 w-6 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
            <span>{formatDuration(result.duration_seconds)}</span>
          </p>
        </Card>
      </div>

      {/* Yüzyıl Bazlı Doğruluk Dağılımı */}
      <Card className="space-y-4 p-5">
        <h2 className="font-serif text-xl font-semibold text-ink-primary">
          Yüzyıl Bazlı Doğruluk Dağılımı
        </h2>
        <div className="space-y-3">
          {centuryBreakdown.map((item) => {
            const pct = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-mono font-medium tabular-nums text-ink-primary">
                    {item.label}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-ink-secondary">
                    {item.correct}/{item.total} (%{pct})
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className={`h-full transition-all ${
                      pct >= 80
                        ? "bg-accent-olive"
                        : pct >= 60
                          ? "bg-accent-brass"
                          : "bg-accent-danger"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Yanlış Sorular ve Tek Tıkla Deftere Aktarım */}
      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink-primary">
            Gözden Geçirilecek Sorular
          </h2>
          <Badge variant={wrongRecords.length === 0 ? "olive" : "crimson"}>
            {wrongRecords.length} Hatalı Yanıt
          </Badge>
        </div>

        {wrongRecords.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            Tüm soruları doğru yanıtladınız. Tebrikler!
          </p>
        ) : (
          <ul className="space-y-3">
            {wrongRecords.map((rec) => (
              <li
                key={rec.question.id}
                className="space-y-2 rounded-archival border border-hairline bg-canvas p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-danger"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-ink-primary">
                      {rec.question.prompt_text}
                    </p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {rec.feedback.focus_year}
                  </span>
                </div>

                {rec.feedback.explanation ? (
                  <p className="pl-6 text-xs leading-relaxed text-ink-secondary">
                    {rec.feedback.explanation}
                  </p>
                ) : null}

                {user ? (
                  <div className="pl-6 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={Boolean(savedIds[rec.question.id]) || savingId === rec.question.id}
                      onClick={() => void handleSaveWrongToNotebook(rec)}
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>
                        {savedIds[rec.question.id]
                          ? "Çalışma Defterine Aktarıldı"
                          : "Çalışma Defterine Aktar"}
                      </span>
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
