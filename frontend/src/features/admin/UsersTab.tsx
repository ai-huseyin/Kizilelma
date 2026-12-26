import { useCallback, useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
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
import type { AdminUserItem, UserRole } from "../../types/api";

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "visitor", label: "Ziyaretçi" },
  { value: "registered", label: "Kayıtlı Öğrenci" },
  { value: "teacher", label: "Öğretmen" },
  { value: "admin", label: "Yönetici" },
];

export function UsersTab() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        page: 1,
        page_size: 50,
      });
      setUsers(res.items);
      setTotal(res.total);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Kullanıcı listesi yüklenemedi.";
      pushToast({ title: "Yükleme Hatası", description: message, tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, pushToast]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleUpdateUser = async (
    userId: string,
    patch: { role?: UserRole; is_active?: boolean },
  ) => {
    setUpdatingId(userId);
    try {
      const updated = await adminApi.updateUser(userId, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      pushToast({
        title: "Kullanıcı Güncellendi",
        description: `${updated.full_name} için yetki/durum güncellendi.`,
        tone: "success",
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Kullanıcı güncellenemedi.";
      pushToast({ title: "Güncelleme Hatası", description: message, tone: "error" });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ad veya e-posta ara..."
              className="rounded-archival border border-hairline bg-elevated py-1.5 pl-8 pr-3 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
            />
          </div>
          <select
            aria-label="Rol Filtresi"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | "")}
            className="rounded-archival border border-hairline bg-elevated px-3 py-1.5 text-sm text-ink-primary focus:border-accent-brass focus:outline-none"
          >
            <option value="">Tüm Roller</option>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <span className="font-mono text-xs text-ink-secondary tabular-nums">
          Toplam {total} kullanıcı
        </span>
      </div>

      {loading ? (
        <Skeleton variant="block" className="h-64" />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" strokeWidth={1.5} />}
          title="Kullanıcı bulunamadı"
          description="Arama veya rol filtresini değiştirerek tekrar deneyebilirsiniz."
        />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-surface text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Kullanıcı</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-surface/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink-primary">{user.full_name}</div>
                      <div className="text-xs text-ink-muted">{user.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`${user.full_name} rolü`}
                        disabled={updatingId === user.id}
                        value={user.role}
                        onChange={(e) =>
                          void handleUpdateUser(user.id, { role: e.target.value as UserRole })
                        }
                        className="rounded-archival border border-hairline bg-elevated px-2.5 py-1 text-xs text-ink-primary focus:border-accent-brass focus:outline-none"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={user.is_active ? "olive" : "crimson"}>
                        {user.is_active ? "Aktif" : "Askıda"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={user.is_active ? "danger" : "secondary"}
                        disabled={updatingId === user.id}
                        onClick={() =>
                          void handleUpdateUser(user.id, { is_active: !user.is_active })
                        }
                      >
                        {user.is_active ? "Askıya Al" : "Aktifleştir"}
                      </Button>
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
