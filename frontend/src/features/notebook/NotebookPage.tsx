import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookOpen,
  Compass,
  Edit3,
  Eye,
  Plus,
  Save,
  Trash2,
  X,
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
  Tabs,
  type TabItem,
} from "../../components/ui";
import { notebookApi } from "../../lib/api";
import { renderSafeMarkdown } from "../../lib/sanitize";
import { useToastStore } from "../../stores/toastStore";
import type { NotebookItemResponse, NotebookTargetType } from "../../types/api";

type FilterKey = "all" | NotebookTargetType;

const FILTER_TABS: TabItem[] = [
  { id: "all", label: "Tümü" },
  { id: "state", label: "Devletler" },
  { id: "event", label: "Olaylar" },
  { id: "year", label: "Yıllar" },
  { id: "story", label: "StoryMaps" },
];

const TARGET_TYPE_LABELS: Record<NotebookTargetType, string> = {
  state: "Devlet",
  event: "Olay",
  year: "Yıl",
  story: "StoryMap",
};

function targetBadgeVariant(type: NotebookTargetType): "crimson" | "brass" | "navy" | "olive" {
  switch (type) {
    case "state":
      return "crimson";
    case "event":
      return "brass";
    case "story":
      return "navy";
    case "year":
      return "olive";
  }
}

interface MarkdownNoteEditorProps {
  title: string;
  onTitleChange: (value: string) => void;
  targetYear: string;
  onTargetYearChange: (value: string) => void;
  noteMd: string;
  onNoteMdChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
  submitLabel: string;
}

function MarkdownNoteEditor({
  title,
  onTitleChange,
  targetYear,
  onTargetYearChange,
  noteMd,
  onNoteMdChange,
  onSave,
  onCancel,
  isSaving,
  submitLabel,
}: MarkdownNoteEditorProps) {
  const [showPreview, setShowPreview] = useState(false);

  const previewHtml = useMemo(() => renderSafeMarkdown(noteMd), [noteMd]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-secondary sm:col-span-3">
          <span>Başlık</span>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Örn: 1453 İstanbul'un Fethi Notları"
            className="rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-secondary">
          <span>İlgili Yıl</span>
          <input
            type="number"
            min={500}
            max={2100}
            value={targetYear}
            onChange={(e) => onTargetYearChange(e.target.value)}
            placeholder="1453"
            className="rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-secondary">
            Markdown Not (**kalın**, *italik*, - liste, ## başlık)
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowPreview((prev) => !prev)}
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            {showPreview ? "Düzenleyiciye Dön" : "Önizleme"}
          </Button>
        </div>

        {showPreview ? (
          <div className="min-h-[120px] rounded-md border border-hairline bg-canvas p-3">
            {previewHtml ? (
              <div
                className="prose-archival text-sm leading-relaxed text-primary"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <p className="text-sm text-muted">Önizlenecek not içeriği henüz girilmedi.</p>
            )}
          </div>
        ) : (
          <textarea
            rows={4}
            value={noteMd}
            onChange={(e) => onNoteMdChange(e.target.value)}
            placeholder="Tarihsel gözlemlerinizi ve çalışma notlarınızı yazın..."
            className="w-full rounded-md border border-hairline bg-canvas p-3 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
          />
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={isSaving}>
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          İptal
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onSave}
          disabled={isSaving || title.trim().length === 0}
        >
          <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

export function NotebookPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newYear, setNewYear] = useState("1453");
  const [newNoteMd, setNewNoteMd] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editNoteMd, setEditNoteMd] = useState("");

  const listQuery = useQuery({
    queryKey: ["notebook", activeFilter],
    queryFn: ({ signal }) =>
      notebookApi.listItems(activeFilter === "all" ? undefined : activeFilter, signal),
    staleTime: 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const parsedYear = newYear.trim() ? Number(newYear.trim()) : null;
      return notebookApi.createItem({
        target_type: "year",
        target_year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : null,
        title: newTitle.trim(),
        note_md: newNoteMd.trim() || null,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notebook"] });
      setIsCreating(false);
      setNewTitle("");
      setNewNoteMd("");
      pushToast({
        title: "Not eklendi",
        description: "Yeni çalışma notunuz deftere kaydedildi.",
        tone: "success",
      });
    },
    onError: () => {
      pushToast({
        title: "Kayıt eklenemedi",
        description: "Not kaydedilirken bir sorun oluştu.",
        tone: "error",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (noteId: string) => {
      const parsedYear = editYear.trim() ? Number(editYear.trim()) : null;
      return notebookApi.updateItem(noteId, {
        title: editTitle.trim(),
        target_year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : null,
        note_md: editNoteMd.trim() || null,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notebook"] });
      setEditingId(null);
      pushToast({
        title: "Not güncellendi",
        description: "Değişiklikler kaydedildi.",
        tone: "success",
      });
    },
    onError: () => {
      pushToast({
        title: "Güncellenemedi",
        description: "Not güncellenirken bir sorun oluştu.",
        tone: "error",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (noteId: string) => notebookApi.deleteItem(noteId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notebook"] });
      pushToast({
        title: "Not silindi",
        description: "Kayıt çalışma defterinizden kaldırıldı.",
        tone: "info",
      });
    },
    onError: () => {
      pushToast({
        title: "Silinemedi",
        description: "Not silinirken bir sorun oluştu.",
        tone: "error",
      });
    },
  });

  const startEditing = (item: NotebookItemResponse) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditYear(item.target_year !== null ? String(item.target_year) : "");
    setEditNoteMd(item.note_md ?? "");
  };

  const openItemOnAtlas = (item: NotebookItemResponse) => {
    if (item.target_type === "story") {
      navigate("/storymaps");
      return;
    }
    const params = new URLSearchParams();
    if (item.target_year !== null) {
      params.set("yil", String(item.target_year));
    }
    if (item.target_type === "state" && item.target_id) {
      params.set("devlet", item.target_id);
    } else if (item.target_type === "event" && item.target_id) {
      params.set("olay", item.target_id);
    }
    const qs = params.toString();
    navigate(qs ? `/?${qs}` : "/");
  };

  const items = listQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-accent-brass">
            Kişisel Arşiv &amp; Yer İmleri
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-primary">Çalışma Defteri</h1>
          <p className="mt-1 text-sm text-secondary">
            Kaydettiğiniz devlet, olay, yıl ve StoryMap notlarını düzenleyin ve tek tıkla haritaya
            geri dönün.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsCreating((prev) => !prev)}
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Yeni Yıl Notu Ekle
        </Button>
      </div>

      {/* Yeni Not Ekleme Formu */}
      {isCreating && (
        <Card className="border-accent-brass/40">
          <CardHeader>
            <CardTitle className="text-xl">Yeni Çalışma Notu</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownNoteEditor
              title={newTitle}
              onTitleChange={setNewTitle}
              targetYear={newYear}
              onTargetYearChange={setNewYear}
              noteMd={newNoteMd}
              onNoteMdChange={setNewNoteMd}
              onSave={() => createMutation.mutate()}
              onCancel={() => setIsCreating(false)}
              isSaving={createMutation.isPending}
              submitLabel="Deftere Kaydet"
            />
          </CardContent>
        </Card>
      )}

      {/* Tür Filtre Sekmeleri */}
      <Tabs
        items={FILTER_TABS}
        activeId={activeFilter}
        onChange={(id) => setActiveFilter(id as FilterKey)}
      />

      {/* Liste */}
      {listQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton variant="block" className="h-44" />
          <Skeleton variant="block" className="h-44" />
        </div>
      ) : listQuery.isError ? (
        <EmptyState
          icon={<Bookmark className="h-6 w-6" strokeWidth={1.5} />}
          title="Çalışma defteri yüklenemedi"
          description="Kayıtlarınıza erişilirken bir sorun oluştu."
          action={
            <Button variant="primary" size="sm" onClick={() => void listQuery.refetch()}>
              Yeniden Dene
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} />}
          title="Henüz kayıtlı not bulunmuyor"
          description="Haritada bir devlet veya olay seçip 'Deftere Kaydet' butonunu kullanabilir ya da yukarıdan yeni not ekleyebilirsiniz."
          action={
            <Button variant="secondary" size="sm" onClick={() => navigate("/")}>
              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
              Atlasa Git
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const renderedHtml = renderSafeMarkdown(item.note_md);

            return (
              <Card key={item.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={targetBadgeVariant(item.target_type)}>
                      {TARGET_TYPE_LABELS[item.target_type]}
                    </Badge>
                    {item.target_year !== null && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-accent-brass">
                        {item.target_year}
                      </span>
                    )}
                  </div>
                  {!isEditing && <CardTitle className="mt-2 text-xl">{item.title}</CardTitle>}
                </CardHeader>

                <CardContent className="flex-1">
                  {isEditing ? (
                    <MarkdownNoteEditor
                      title={editTitle}
                      onTitleChange={setEditTitle}
                      targetYear={editYear}
                      onTargetYearChange={setEditYear}
                      noteMd={editNoteMd}
                      onNoteMdChange={setEditNoteMd}
                      onSave={() => updateMutation.mutate(item.id)}
                      onCancel={() => setEditingId(null)}
                      isSaving={updateMutation.isPending}
                      submitLabel="Güncelle"
                    />
                  ) : renderedHtml ? (
                    <div
                      className="prose-archival text-sm leading-relaxed text-secondary"
                      dangerouslySetInnerHTML={{ __html: renderedHtml }}
                    />
                  ) : (
                    <p className="text-xs italic text-muted">Ek açıklama girilmemiş.</p>
                  )}
                </CardContent>

                {!isEditing && (
                  <CardFooter className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${item.title} notunu düzenle`}
                        onClick={() => startEditing(item)}
                      >
                        <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Düzenle
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${item.title} notunu sil`}
                        onClick={() => deleteMutation.mutate(item.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-accent-crimson" strokeWidth={1.5} />
                        Sil
                      </Button>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openItemOnAtlas(item)}
                    >
                      <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {item.target_type === "story" ? "Turlara Git" : "Haritada Gör"}
                    </Button>
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default NotebookPage;
