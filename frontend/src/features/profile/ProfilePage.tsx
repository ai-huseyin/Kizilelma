import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Moon,
  Printer,
  Save,
  Sun,
  Target,
  User as UserIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, EmptyState, Skeleton } from "../../components/ui";
import { ApiError, authApi, notebookApi, quizzesApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { useToastStore } from "../../stores/toastStore";
import type { CenturyMasteryItem, MasteryLevel } from "../../types/api";

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  mastered: "Usta",
  developing: "Gelişiyor",
  weak: "Zayıf",
};

const MASTERY_BADGE_VARIANTS: Record<MasteryLevel, "olive" | "brass" | "crimson"> = {
  mastered: "olive",
  developing: "brass",
  weak: "crimson",
};

const ROLE_LABELS: Record<string, string> = {
  registered: "Kayıtlı Öğrenci",
  teacher: "Öğretmen",
  admin: "Yönetici",
  visitor: "Ziyaretçi",
};

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const pushToast = useToastStore((s) => s.pushToast);

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const analyticsQuery = useQuery({
    queryKey: ["my-quiz-analytics"],
    queryFn: ({ signal }) => quizzesApi.getMyAnalytics(signal),
    enabled: Boolean(user),
  });

  const notebookQuery = useQuery({
    queryKey: ["profile-notebook-summary"],
    queryFn: ({ signal }) => notebookApi.listItems(undefined, signal),
    enabled: Boolean(user),
  });

  const handleThemeChange = async (nextTheme: "light" | "dark") => {
    setTheme(nextTheme);
    try {
      await authApi.updateMe({ preferred_theme: nextTheme });
      pushToast({
        title: "Tema tercihi güncellendi",
        description:
          nextTheme === "light" ? "Parşömen ve Mürekkep teması seçildi." : "Gece Gözlemevi teması seçildi.",
        tone: "info",
      });
    } catch {
      // Theme is already applied locally; silent fallback if offline
    }
  };

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) return;
    setIsSavingProfile(true);
    try {
      await authApi.updateMe({ full_name: trimmed });
      pushToast({
        title: "Profil güncellendi",
        description: "Ad soyad bilginiz kaydedildi.",
        tone: "success",
      });
    } catch (error) {
      pushToast({
        title: "Profil güncellenemedi",
        description: error instanceof ApiError ? error.message : "Bir hata oluştu.",
        tone: "error",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const analytics = analyticsQuery.data;
  const masteredCount =
    analytics?.centuries.filter((c) => c.total_answered > 0 && c.mastery_level === "mastered")
      .length ?? 0;

  const milestones = [
    {
      id: "first-session",
      title: "İlk Değerlendirme",
      description: "En az 1 sınav oturumunu tamamlamak",
      achieved: (analytics?.completed_sessions ?? 0) >= 1,
      icon: <Compass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "ten-correct",
      title: "Tarih Araştırmacısı",
      description: "Toplam 10 doğru yanıta ulaşmak",
      achieved: (analytics?.total_correct ?? 0) >= 10,
      icon: <Target className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "century-master",
      title: "Yüzyıl Uzmanı",
      description: "En az bir yüzyılda %80 üzeri ustalık yakalamak",
      achieved: masteredCount >= 1,
      icon: <Award className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "notebook-keeper",
      title: "Arşiv Not Tutucusu",
      description: "Çalışma Defterinde en az 3 not biriktirmek",
      achieved: (notebookQuery.data?.total ?? 0) >= 3,
      icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-accent-brass">
            <UserIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Akademik Profil</span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-ink-primary">
            {user?.full_name ?? "Kullanıcı Profili"}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span>{user?.email}</span>
            {user ? <Badge variant="brass">{ROLE_LABELS[user.role] ?? user.role}</Badge> : null}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Yazdırılabilir Çalışma Özeti (PDF)</span>
          </Button>
          <Link
            to="/quiz"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-archival border border-accent-crimson bg-accent-crimson px-3.5 text-sm font-medium text-elevated transition-colors duration-fast hover:bg-accent-crimson-hover"
          >
            <span>Yeni Sınav Başlat</span>
          </Link>
        </div>
      </header>

      {/* İstatistik Özeti */}
      {analyticsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton variant="block" className="h-24" />
          <Skeleton variant="block" className="h-24" />
          <Skeleton variant="block" className="h-24" />
          <Skeleton variant="block" className="h-24" />
        </div>
      ) : analyticsQuery.isError ? (
        <EmptyState
          title="Analiz verileri yüklenemedi"
          description="Sınav geçmişi ve yüzyıl ustalığı bilgilerine şu an ulaşılamıyor."
        />
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print-break-inside-avoid">
            <Card className="space-y-1 p-4">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Tamamlanan Sınav
              </span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink-primary">
                {analytics.completed_sessions}
              </p>
              <span className="font-mono text-xs tabular-nums text-ink-secondary">
                Toplam {analytics.total_sessions} oturum
              </span>
            </Card>

            <Card className="space-y-1 p-4">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Genel Doğruluk
              </span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-accent-crimson">
                %{analytics.overall_accuracy_percent.toFixed(1)}
              </p>
              <span className="font-mono text-xs tabular-nums text-ink-secondary">
                {analytics.total_correct} / {analytics.total_answered} soru
              </span>
            </Card>

            <Card className="space-y-1 p-4">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Tekrar Bekleyen
              </span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink-primary">
                {analytics.retry_wrong_count}
              </p>
              <span className="text-xs text-ink-secondary">Hatalı yanıtlanan soru</span>
            </Card>

            <Card className="space-y-1 p-4">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Zayıf Yüzyıl Sayısı
              </span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink-primary">
                {analytics.weak_centuries.length}
              </p>
              <span className="text-xs text-ink-secondary">Odaklanılması önerilen</span>
            </Card>
          </div>

          {/* Yüzyıl Bazlı Ustalık Çubukları */}
          <Card className="space-y-4 p-5 print-break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <h2 className="font-serif text-xl font-semibold text-ink-primary">
                Yüzyıl Bazlı Ustalık Göstergeleri
              </h2>
              <span className="font-mono text-xs text-ink-muted">1200–1699 Dönemi</span>
            </div>

            <div className="space-y-4">
              {analytics.centuries.map((century: CenturyMasteryItem) => {
                const barColor =
                  century.total_answered === 0
                    ? "bg-hairline"
                    : century.mastery_level === "mastered"
                      ? "bg-accent-olive"
                      : century.mastery_level === "developing"
                        ? "bg-accent-brass"
                        : "bg-accent-danger";

                return (
                  <div key={century.century_label} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold tabular-nums text-ink-primary">
                          {century.century_label}
                        </span>
                        {century.total_answered > 0 ? (
                          <Badge variant={MASTERY_BADGE_VARIANTS[century.mastery_level]}>
                            {MASTERY_LABELS[century.mastery_level]}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Veri Yok</Badge>
                        )}
                      </div>
                      <span className="font-mono text-xs tabular-nums text-ink-secondary">
                        {century.correct_count}/{century.total_answered} doğru (
                        %{century.accuracy_percent.toFixed(0)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className={`h-full transition-all duration-normal ${barColor}`}
                        style={{
                          width: `${century.total_answered > 0 ? Math.max(4, century.accuracy_percent) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Akademik Kilometre Taşları */}
        <Card className="space-y-4 p-5 lg:col-span-7 print-break-inside-avoid">
          <h2 className="font-serif text-xl font-semibold text-ink-primary">
            Akademik Kilometre Taşları
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {milestones.map((item) => (
              <div
                key={item.id}
                className={`flex items-start gap-3 rounded-archival border p-3 ${
                  item.achieved
                    ? "border-accent-olive/50 bg-accent-olive/10"
                    : "border-hairline bg-canvas opacity-75"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-archival border ${
                    item.achieved
                      ? "border-accent-olive/40 bg-elevated text-accent-olive"
                      : "border-hairline bg-surface text-ink-muted"
                  }`}
                >
                  {item.achieved ? (
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    item.icon
                  )}
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink-primary">{item.title}</p>
                  <p className="text-xs text-ink-secondary">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Profil ve Tema Tercihi (Yazdırırken gizlenir) */}
        <Card className="no-print space-y-5 p-5 lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-ink-primary">
            Hesap ve Görünüm Tercihleri
          </h2>

          <form onSubmit={(e) => void handleSaveName(e)} className="space-y-3">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-ink-primary">Ad Soyad</span>
              <input
                type="text"
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary"
              />
            </label>
            <Button type="submit" variant="secondary" size="sm" disabled={isSavingProfile}>
              <Save className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{isSavingProfile ? "Kaydediliyor..." : "Adı Güncelle"}</span>
            </Button>
          </form>

          <div className="space-y-2 border-t border-hairline pt-4">
            <span className="block text-sm font-medium text-ink-primary">Tema Tercihi</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={theme === "light"}
                onClick={() => void handleThemeChange("light")}
                className={`flex items-center justify-center gap-2 rounded-archival border px-3 py-2 text-xs font-medium ${
                  theme === "light"
                    ? "border-accent-brass bg-surface text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary"
                }`}
              >
                <Sun className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Parşömen</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === "dark"}
                onClick={() => void handleThemeChange("dark")}
                className={`flex items-center justify-center gap-2 rounded-archival border px-3 py-2 text-xs font-medium ${
                  theme === "dark"
                    ? "border-accent-brass bg-surface text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary"
                }`}
              >
                <Moon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Gece Gözlemevi</span>
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Yazdırılabilir Çalışma Defteri Özeti */}
      {notebookQuery.data && notebookQuery.data.items.length > 0 ? (
        <Card className="space-y-3 p-5 print-break-inside-avoid">
          <h2 className="font-serif text-xl font-semibold text-ink-primary">
            Çalışma Defteri Özeti ({notebookQuery.data.total} Not)
          </h2>
          <ul className="space-y-2">
            {notebookQuery.data.items.slice(0, 10).map((note) => (
              <li
                key={note.id}
                className="flex items-baseline justify-between gap-3 border-b border-hairline pb-2 text-sm last:border-b-0"
              >
                <span className="font-medium text-ink-primary">{note.title}</span>
                {note.target_year ? (
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {note.target_year}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

export default ProfilePage;
