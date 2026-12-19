import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { hasRequiredRole, useAuthStore } from "../../stores/authStore";
import type { UserRole } from "../../types/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui";

export interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
  redirectTo?: string;
}

export function RoleGuard({
  allowedRoles,
  children,
  redirectTo = "/giris",
}: RoleGuardProps) {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);

  if (!user) {
    return <Navigate to={redirectTo} state={{ from: location.pathname }} replace />;
  }

  if (!hasRequiredRole(user.role, allowedRoles)) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card role="alert">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-archival border border-accent-danger/30 bg-accent-danger/10 text-accent-danger">
              <ShieldAlert className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <CardTitle>Erişim Yetkisi Gerekli</CardTitle>
            <CardDescription>
              Bu bölüm yalnızca yetkili hesap rolleri tarafından görüntülenebilir. Mevcut hesap
              rolünüz bu sayfa için yeterli değil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-archival border border-hairline bg-surface px-3.5 py-2 text-sm font-medium text-ink-primary hover:border-hairline-strong"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Tarih Atlasına Dön</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
