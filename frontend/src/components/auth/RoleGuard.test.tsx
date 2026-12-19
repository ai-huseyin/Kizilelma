import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "../../stores/authStore";
import type { UserPublic } from "../../types/api";
import { RoleGuard } from "./RoleGuard";

function createUser(role: UserPublic["role"]): UserPublic {
  return {
    id: `user-${role}`,
    full_name: `Test ${role}`,
    email: `${role}@kronoharita.org`,
    role,
    is_active: true,
    preferred_theme: "light",
    last_login_at: null,
    created_at: "2026-01-01T00:00:00Z",
  };
}

function renderProtectedRoute(allowedRoles: UserPublic["role"][]) {
  return render(
    <MemoryRouter initialEntries={["/yonetim"]}>
      <Routes>
        <Route path="/giris" element={<h1>Giriş Sayfası</h1>} />
        <Route path="/" element={<h1>Ana Atlas</h1>} />
        <Route
          path="/yonetim"
          element={
            <RoleGuard allowedRoles={allowedRoles}>
              <h1>Yönetici Stüdyosu</h1>
            </RoleGuard>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("RoleGuard", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it("redirects unauthenticated visitors to /giris", () => {
    renderProtectedRoute(["admin"]);
    expect(screen.getByRole("heading", { name: "Giriş Sayfası" })).toBeInTheDocument();
  });

  it("shows access denied alert when authenticated user lacks required role", () => {
    useAuthStore.getState().setSession("token-123", createUser("registered"));
    renderProtectedRoute(["admin"]);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Erişim Yetkisi Gerekli")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Yönetici Stüdyosu" })).not.toBeInTheDocument();
  });

  it("renders protected children when user has an allowed role", () => {
    useAuthStore.getState().setSession("token-admin", createUser("admin"));
    renderProtectedRoute(["admin"]);

    expect(screen.getByRole("heading", { name: "Yönetici Stüdyosu" })).toBeInTheDocument();
  });
});
