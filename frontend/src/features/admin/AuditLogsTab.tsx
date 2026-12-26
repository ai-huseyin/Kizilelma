import { useCallback, useEffect, useState } from "react";
import { Download, ScrollText } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Skeleton,
} from "../../components/ui";
import { ApiError, adminApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type { AuditLogItem } from "../../types/api";

export function AuditLogsTab() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [exportingFormat, setExportingFormat] = useState<"json" | "geojson" | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listAuditLogs({
        action: actionFilter.trim() || undefined,
        entity_type: entityFilter.trim() || undefined,
        page: 1,
        page_size: 50,
      });
      setLogs(res.items);
      setTotal(res.total);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Denetim kayıtları yüklenemedi.";
      pushToast({ title: "Yükleme Hatası", description: message, tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [actionFilter, entityFilter, pushToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExport = async (format: "json" | "geojson") => {
    setExportingFormat(format);
    try {
      const { blob, filename } = await adminApi.exportData(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      pushToast({
        title: "Dışa Aktarım Tamamlandı",
        description: `${filename} indirildi.`,
        tone: "success",
      });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Yedek indirilemedi.";
      pushToast({ title: "İndirme Hatası", description: message, tone: "error" });
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Aksiyon filtresi (ör. question.approved)"
            className="rounded-archival border border-hairline bg-elevated px-3 py-1.5 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
          />
          <input
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Varlık tipi (ör. state, border)"
            className="rounded-archival border border-hairline bg-elevated px-3 py-1.5 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-ink-secondary tabular-nums">
            {total} kayıt
          </span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            isLoading={exportingFormat === "json"}
            leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.5} />}
            onClick={() => void handleExport("json")}
          >
            JSON Yedek
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            isLoading={exportingFormat === "geojson"}
            leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.5} />}
            onClick={() => void handleExport("geojson")}
          >
            GeoJSON Yedek
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton variant="block" className="h-64" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-6 w-6" strokeWidth={1.5} />}
          title="Denetim kaydı bulunamadı"
          description="Filtreleri temizleyerek tüm yönetici işlemlerini görüntüleyebilirsiniz."
        />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-surface text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Zaman</th>
                  <th className="px-4 py-3">Aksiyon</th>
                  <th className="px-4 py-3">Varlık</th>
                  <th className="px-4 py-3">Aktör</th>
                  <th className="px-4 py-3">Değişiklik Özeti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                      {new Date(log.created_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="navy">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-ink-primary">
                        {log.entity_type}
                      </span>
                      {log.entity_id ? (
                        <div className="font-mono text-[11px] text-ink-muted">
                          {log.entity_id.slice(0, 8)}…
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                      {log.actor_user_id ? `${log.actor_user_id.slice(0, 8)}…` : "Sistem"}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-ink-secondary">
                      {log.diff_json ? JSON.stringify(log.diff_json) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
