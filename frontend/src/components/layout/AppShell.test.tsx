import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { AppShell } from "./AppShell";

function renderShell(initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppShell>
          <h1>Atlas İçeriği</h1>
        </AppShell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AppShell — Tema ve Cmd+K Küresel Arama", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useThemeStore.getState().setTheme("light");
    useAuthStore.getState().clearSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("toggles between light (Parşömen) and dark (Gece Gözlemevi) themes", async () => {
    const user = userEvent.setup();
    renderShell();

    expect(document.documentElement.dataset.theme).toBe("light");

    const toggleButton = screen.getByRole("button", {
      name: /Gece Gözlemevi karanlık temasına geç/i,
    });
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    await user.click(toggleButton);

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(
      screen.getByRole("button", { name: /Parşömen ve Mürekkep aydınlık temasına geç/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("opens Cmd+K search modal via keyboard shortcut, searches and closes on Escape", async () => {
    const user = userEvent.setup();
    const searchSpy = vi.spyOn(searchApi, "search").mockResolvedValue({
      query: "Osmanlı",
      total: 1,
      results: [
        {
          entity_type: "state",
          id: "state-ottoman",
          title: "Osmanlı İmparatorluğu",
          subtitle: "Anadolu & Balkanlar",
          slug: "osmanli-imparatorlugu",
          year: 1453,
          score: 0.96,
        },
      ],
    });

    renderShell();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.keyboard("{Control>}k{/Control}");

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    const input = screen.getByRole("combobox");
    expect(input).toHaveFocus();

    await user.type(input, "Osmanlı");

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith("Osmanlı", 12, expect.any(AbortSignal));
    });

    expect(await screen.findByText("Osmanlı İmparatorluğu")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps JWT access token strictly in memory and never writes it to localStorage", () => {
    useAuthStore.getState().setSession("secret-jwt-access-token", {
      id: "u-1",
      full_name: "Mehmet Kaya",
      email: "mehmet@kronoharita.org",
      role: "teacher",
      is_active: true,
      preferred_theme: "light",
      last_login_at: null,
      created_at: "2026-01-01T00:00:00Z",
    });

    expect(useAuthStore.getState().accessToken).toBe("secret-jwt-access-token");

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      const value = key ? window.localStorage.getItem(key) : null;
      expect(value).not.toContain("secret-jwt-access-token");
    }
  });
});
