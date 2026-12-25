import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi, notebookApi, quizzesApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { ProfilePage } from "./ProfilePage";

function renderProfile() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/profil"]}>
        <Routes>
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/quiz" element={<div>Quiz</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ProfilePage — Yüzyıl Ustalık Çubukları, Kilometre Taşları ve PDF Yazdırma", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: "token",
      user: {
        id: "user-1",
        full_name: "Kemal Tarih",
        email: "kemal@example.com",
        role: "registered",
        is_active: true,
        preferred_theme: "light",
        last_login_at: null,
        created_at: "2026-12-26T00:00:00Z",
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders century mastery bars, milestones, and triggers print summary", async () => {
    vi.spyOn(quizzesApi, "getMyAnalytics").mockResolvedValue({
      total_sessions: 4,
      completed_sessions: 3,
      total_answered: 20,
      total_correct: 16,
      overall_accuracy_percent: 80,
      retry_wrong_count: 4,
      centuries: [
        {
          century_label: "1400-1499",
          year_from: 1400,
          year_to: 1499,
          total_answered: 10,
          correct_count: 9,
          accuracy_percent: 90,
          mastery_level: "mastered",
        },
        {
          century_label: "1500-1599",
          year_from: 1500,
          year_to: 1599,
          total_answered: 10,
          correct_count: 5,
          accuracy_percent: 50,
          mastery_level: "weak",
        },
      ],
      weak_centuries: [
        {
          century_label: "1500-1599",
          year_from: 1500,
          year_to: 1599,
          total_answered: 10,
          correct_count: 5,
          accuracy_percent: 50,
          mastery_level: "weak",
        },
      ],
    });

    vi.spyOn(notebookApi, "listItems").mockResolvedValue({
      items: [
        {
          id: "n-1",
          user_id: "user-1",
          target_type: "state",
          target_id: "st-1",
          target_year: 1453,
          title: "İstanbul Fethi Notları",
          note_md: "Detay",
          created_at: "2026-12-26T00:00:00Z",
          updated_at: "2026-12-26T00:00:00Z",
        },
      ],
      total: 1,
    });

    const updateMeSpy = vi.spyOn(authApi, "updateMe").mockResolvedValue({
      id: "user-1",
      full_name: "Kemal Tarih",
      email: "kemal@example.com",
      role: "registered",
      is_active: true,
      preferred_theme: "dark",
      last_login_at: null,
      created_at: "2026-12-26T00:00:00Z",
    });

    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    const user = userEvent.setup();
    renderProfile();

    expect(await screen.findByText("1400-1499")).toBeInTheDocument();
    expect(screen.getByText("Usta")).toBeInTheDocument();
    expect(screen.getByText("1500-1599")).toBeInTheDocument();
    expect(screen.getByText("Zayıf")).toBeInTheDocument();
    expect(screen.getByText("İstanbul Fethi Notları")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Yazdırılabilir Çalışma Özeti/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /Gece Gözlemevi/i }));
    await waitFor(() => {
      expect(updateMeSpy).toHaveBeenCalledWith({ preferred_theme: "dark" });
    });
  });
});
