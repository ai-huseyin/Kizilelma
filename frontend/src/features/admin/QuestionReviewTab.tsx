import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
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
} from "../../components/ui";
import { ApiError, adminApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type {
  AdminPendingQuestionItem,
  QuestionDifficulty,
  QuestionType,
  ReviewDecision,
} from "../../types/api";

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

export function QuestionReviewTab() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [items, setItems] = useState<AdminPendingQuestionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listPendingQuestions(1, 20);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Onay kuyruğu yüklenemedi.";
      pushToast({ title: "Yükleme Hatası", description: message, tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const handleReview = async (questionId: string, decision: ReviewDecision) => {
    const note = (reviewNotes[questionId] ?? "").trim();
    if (decision === "rejected" && note.length < 3) {
      pushToast({
        title: "Gerekçe Gerekli",
        description: "Soruyu reddetmek için en az 3 karakterlik bir inceleme notu yazın.",
        tone: "error",
      });
      return;
    }

    setProcessingId(questionId);
    try {
      await adminApi.reviewQuestion(questionId, {
        decision,
        review_note: note || null,
      });
      setItems((prev) => prev.filter((item) => item.id !== questionId));
      setTotal((prev) => Math.max(0, prev - 1));
      pushToast({
        title: decision === "approved" ? "Soru Onaylandı" : "Soru Reddedildi",
        description:
          decision === "approved"
            ? "Soru quiz havuzuna eklendi ve denetim günlüğüne işlendi."
            : "Soru ret gerekçesiyle öğretmene iletildi.",
        tone: decision === "approved" ? "success" : "info",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "İnceleme işlemi kaydedilemedi.";
      pushToast({ title: "İşlem Hatası", description: message, tone: "error" });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton variant="block" className="h-44" />
        <Skeleton variant="block" className="h-44" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<HelpCircle className="h-6 w-6" strokeWidth={1.5} />}
        title="Onay bekleyen soru bulunmuyor"
        description="Öğretmenler tarafından önerilen yeni sorular burada listelenecektir."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-secondary">
          Kuyrukta bekleyen toplam{" "}
          <span className="font-mono font-semibold text-ink-primary tabular-nums">{total}</span>{" "}
          soru var.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void loadPending()}>
          Listeyi Yenile
        </Button>
      </div>

      {items.map((item) => (
        <Card key={item.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brass">Beklemede</Badge>
                <Badge variant="neutral">
                  {QUESTION_TYPE_LABELS[item.question_type] ?? item.question_type}
                </Badge>
                <Badge variant="navy">
                  {DIFFICULTY_LABELS[item.difficulty] ?? item.difficulty}
                </Badge>
                <span className="font-mono text-xs text-ink-secondary tabular-nums">
                  {item.year_from} – {item.year_to}
                </span>
              </div>
              <span className="font-mono text-xs text-ink-muted">
                {new Date(item.created_at).toLocaleString("tr-TR")}
              </span>
            </div>
            <CardTitle className="pt-2 text-lg">{item.prompt_text}</CardTitle>
            {item.explanation ? (
              <CardDescription>{item.explanation}</CardDescription>
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4">
            {item.options.length > 0 ? (
              <div className="space-y-1.5 rounded-archival border border-hairline bg-surface/60 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Quiz Kartı Önizlemesi ({item.options.length} seçenek)
                </p>
                <ul className="space-y-1.5">
                  {item.options.map((opt) => (
                    <li
                      key={opt.id}
                      className={`flex items-center justify-between rounded-archival border px-3 py-1.5 text-sm ${
                        opt.is_correct
                          ? "border-accent-olive/40 bg-accent-olive/10 text-ink-primary"
                          : "border-hairline bg-elevated text-ink-secondary"
                      }`}
                    >
                      <span>{opt.option_text}</span>
                      {opt.is_correct ? (
                        <Badge variant="olive">Doğru</Badge>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="space-y-2">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink-secondary">
                  İnceleme Notu (Reddetme durumunda zorunlu)
                </span>
                <textarea
                  rows={2}
                  value={reviewNotes[item.id] ?? ""}
                  onChange={(e) =>
                    setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Öğretmene iletilecek geri bildirim veya düzeltme notu..."
                  className="w-full rounded-archival border border-hairline bg-elevated px-3 py-2 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={processingId === item.id}
                  leftIcon={<XCircle className="h-4 w-4" strokeWidth={1.5} />}
                  onClick={() => void handleReview(item.id, "rejected")}
                >
                  Reddet
                </Button>
                <Button
                  type="button"
                  size="sm"
                  isLoading={processingId === item.id}
                  leftIcon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />}
                  onClick={() => void handleReview(item.id, "approved")}
                >
                  Onayla ve Yayınla
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
