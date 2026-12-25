import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapApi, notebookApi, quizzesApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import type {
  FocusCoords,
  MapGeoJSONFeatureCollection,
  QuizAnswerFeedbackResponse,
  QuizSessionStartResponse,
  StateDetailResponse,
} from "../../types/api";
import { QuizStudioPage } from "./QuizStudioPage";

vi.mock("./QuizFeedbackMap", () => ({
  QuizFeedbackMap: ({
    interactiveClick,
    onSelectCoords,
    feedback,
    focusYear,
  }: {
    interactiveClick: boolean;
    onSelectCoords: (coords: FocusCoords) => void;
    feedback: QuizAnswerFeedbackResponse | null;
    focusYear: number;
  }) => (
    <div data-testid="quiz-feedback-map">
      <span data-testid="map-focus-year">{feedback ? feedback.focus_year : focusYear}</span>
      {feedback?.focus_coords ? (
        <span data-testid="map-focus-coords">
          {feedback.focus_coords.lat},{feedback.focus_coords.lng}
        </span>
      ) : null}
      {interactiveClick ? (
        <button
          type="button"
          onClick={() => onSelectCoords({ lat: 41.01, lng: 28.97 })}
        >
          Konum İşaretle (Mock)
        </button>
      ) : null}
    </div>
  ),
}));

const EMPTY_SNAPSHOT: MapGeoJSONFeatureCollection = {
  type: "FeatureCollection",
  features: [],
  metadata: {},
};

const MOCK_STATE_DETAIL: StateDetailResponse = {
  id: "state-osmanli",
  name: "Osmanlı İmparatorluğu",
  slug: "osmanli",
  short_summary: "Anadolu ve Balkanlar merkezli imparatorluk.",
  full_description: null,
  capital_name: "İstanbul",
  founding_year: 1299,
  dissolution_year: 1922,
  color_hex: "#8B2635",
  region_tag: "Anadolu",
  queried_year: null,
  active_ruler: null,
  rulers: [],
  events: [],
};

const MOCK_SESSION: QuizSessionStartResponse = {
  session_id: "sess-1",
  mode: "standard",
  assignment_id: null,
  assignment_title: null,
  total_questions: 4,
  created_at: "2026-12-26T00:00:00Z",
  questions: [
    {
      id: "q-mcq",
      prompt_text: "1453 yılında İstanbul'u fetheden hükümdar kimdir?",
      question_type: "mcq",
      year_from: 1453,
      year_to: 1453,
      state_id: "state-osmanli",
      event_id: null,
      difficulty: "easy",
      options: [
        { id: "opt-1", option_text: "II. Mehmed", pair_role: null },
        { id: "opt-2", option_text: "I. Selim", pair_role: null },
      ],
    },
    {
      id: "q-map",
      prompt_text: "Haritada İstanbul'un konumunu işaretleyiniz.",
      question_type: "map_click",
      year_from: 1453,
      year_to: 1453,
      state_id: "state-osmanli",
      event_id: "ev-fetih",
      difficulty: "medium",
      options: [],
    },
    {
      id: "q-chron",
      prompt_text: "Olayları kronolojik olarak sıralayınız.",
      question_type: "chronology",
      year_from: 1389,
      year_to: 1453,
      state_id: null,
      event_id: null,
      difficulty: "medium",
      options: [
        { id: "ch-2", option_text: "İstanbul'un Fethi (1453)", pair_role: null },
        { id: "ch-1", option_text: "I. Kosova Savaşı (1389)", pair_role: null },
      ],
    },
    {
      id: "q-ce",
      prompt_text: "Neden ve sonuçları eşleştiriniz.",
      question_type: "cause_effect_match",
      year_from: 1453,
      year_to: 1517,
      state_id: null,
      event_id: null,
      difficulty: "hard",
      options: [
        { id: "ce-c1", option_text: "İstanbul'un Fethi", pair_role: "cause" },
        { id: "ce-e1", option_text: "İpek Yolu kontrolü", pair_role: "effect" },
      ],
    },
  ],
};

function renderQuizStudio(initialEntry = "/quiz") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/quiz" element={<QuizStudioPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("QuizStudioPage — 4 Soru Tipi, Harita Geri Bildirimi ve Sonuç Analizi", () => {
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

  it("prefills state context from query params and starts session via join code", async () => {
    vi.spyOn(mapApi, "getSnapshot").mockResolvedValue(EMPTY_SNAPSHOT);
    vi.spyOn(mapApi, "getStateDetail").mockResolvedValue(MOCK_STATE_DETAIL);
    const startSpy = vi.spyOn(quizzesApi, "startSession").mockResolvedValue(MOCK_SESSION);

    const user = userEvent.setup();
    renderQuizStudio("/quiz?state=osmanli&year=1453");

    expect(await screen.findByText(/Atlas Bağlamı: Osmanlı İmparatorluğu/i)).toBeInTheDocument();

    const codeInput = screen.getByPlaceholderText("Örn: OSM453");
    await user.type(codeInput, "osm453");
    await user.click(screen.getByRole("button", { name: /Sınavı Başlat/i }));

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith({
        join_code: "OSM453",
        count: 10,
      });
    });

    expect(
      await screen.findByText("1453 yılında İstanbul'u fetheden hükümdar kimdir?"),
    ).toBeInTheDocument();
  });

  it("completes all 4 question types with live map feedback and saves wrong question to notebook", async () => {
    vi.spyOn(mapApi, "getSnapshot").mockResolvedValue(EMPTY_SNAPSHOT);
    vi.spyOn(quizzesApi, "startSession").mockResolvedValue(MOCK_SESSION);

    const submitSpy = vi
      .spyOn(quizzesApi, "submitAnswer")
      .mockResolvedValueOnce({
        answer_id: "ans-1",
        session_id: "sess-1",
        question_id: "q-mcq",
        question_type: "mcq",
        is_correct: true,
        explanation: "Fatih Sultan Mehmed 1453 yılında İstanbul'u fethetti.",
        option_feedback: null,
        distance_km: null,
        tolerance_km: null,
        focus_coords: { lat: 41.01, lng: 28.97 },
        focus_year: 1453,
        state_id: "state-osmanli",
        event_id: null,
        correct_option_ids: ["opt-1"],
      })
      .mockResolvedValueOnce({
        answer_id: "ans-2",
        session_id: "sess-1",
        question_id: "q-map",
        question_type: "map_click",
        is_correct: true,
        explanation: "Doğru konum işaretlendi.",
        option_feedback: null,
        distance_km: 12.4,
        tolerance_km: 150,
        focus_coords: { lat: 41.01, lng: 28.97 },
        focus_year: 1453,
        state_id: "state-osmanli",
        event_id: "ev-fetih",
        correct_option_ids: [],
      })
      .mockResolvedValueOnce({
        answer_id: "ans-3",
        session_id: "sess-1",
        question_id: "q-chron",
        question_type: "chronology",
        is_correct: false,
        explanation: "1389 I. Kosova Savaşı, 1453 Fetih'ten öncedir.",
        option_feedback: null,
        distance_km: null,
        tolerance_km: null,
        focus_coords: null,
        focus_year: 1389,
        state_id: null,
        event_id: null,
        correct_option_ids: ["ch-1", "ch-2"],
      })
      .mockResolvedValueOnce({
        answer_id: "ans-4",
        session_id: "sess-1",
        question_id: "q-ce",
        question_type: "cause_effect_match",
        is_correct: true,
        explanation: "Fetih ticaret yollarının kontrolünü sağladı.",
        option_feedback: null,
        distance_km: null,
        tolerance_km: null,
        focus_coords: null,
        focus_year: 1453,
        state_id: null,
        event_id: null,
        correct_option_ids: [],
      });

    vi.spyOn(quizzesApi, "completeSession").mockResolvedValue({
      session_id: "sess-1",
      total_questions: 4,
      answered_count: 4,
      correct_count: 3,
      score_percent: 75,
      duration_seconds: 95,
      completed_at: "2026-12-26T00:02:00Z",
    });

    const notebookSpy = vi.spyOn(notebookApi, "createItem").mockResolvedValue({
      id: "note-1",
      user_id: "user-1",
      target_type: "year",
      target_id: null,
      target_year: 1389,
      title: "Tekrar Notu (1389)",
      note_md: "",
      created_at: "2026-12-26T00:02:00Z",
      updated_at: "2026-12-26T00:02:00Z",
    });

    const user = userEvent.setup();
    renderQuizStudio();

    await user.click(screen.getByRole("button", { name: /Sınavı Başlat/i }));

    // 1. MCQ via keyboard '1' shortcut
    expect(
      await screen.findByText("1453 yılında İstanbul'u fetheden hükümdar kimdir?"),
    ).toBeInTheDocument();
    await user.keyboard("1");
    await user.click(screen.getByRole("button", { name: /Yanıtı Gönder/i }));

    expect(await screen.findByText("Doğru Yanıt")).toBeInTheDocument();
    expect(screen.getByTestId("map-focus-coords")).toHaveTextContent("41.01,28.97");
    await user.click(screen.getByRole("button", { name: /Sonraki Soru/i }));

    // 2. Map click
    expect(
      await screen.findByText("Haritada İstanbul'un konumunu işaretleyiniz."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Konum İşaretle \(Mock\)/i }));
    await user.click(screen.getByRole("button", { name: /Yanıtı Gönder/i }));
    expect(await screen.findByText(/Mesafe: 12.4 km/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Sonraki Soru/i }));

    // 3. Chronology reorder
    expect(
      await screen.findByText("Olayları kronolojik olarak sıralayınız."),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /I\. Kosova Savaşı \(1389\) öğesini yukarı taşı/i }),
    );
    await user.click(screen.getByRole("button", { name: /Yanıtı Gönder/i }));
    expect(await screen.findByText("Yanlış Yanıt")).toBeInTheDocument();
    expect(screen.getByTestId("map-focus-year")).toHaveTextContent("1389");
    await user.click(screen.getByRole("button", { name: /Sonraki Soru/i }));

    // 4. Multi-pair Cause-Effect match
    expect(await screen.findByText("Neden ve sonuçları eşleştiriniz.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /İstanbul'un Fethi/i }));
    await user.click(screen.getByRole("button", { name: /İpek Yolu kontrolü/i }));
    await user.click(screen.getByRole("button", { name: /Yanıtı Gönder/i }));
    expect(await screen.findByText("Doğru Yanıt")).toBeInTheDocument();

    expect(submitSpy).toHaveBeenCalledTimes(4);
    await user.click(screen.getByRole("button", { name: /Sınavı Tamamla/i }));

    // Result screen
    expect(await screen.findByText("Sınav Tamamlandı")).toBeInTheDocument();
    expect(screen.getByText("%75")).toBeInTheDocument();
    expect(screen.getByText("3 / 4")).toBeInTheDocument();

    // Save wrong question to notebook
    await user.click(screen.getByRole("button", { name: /Çalışma Defterine Aktar/i }));
    await waitFor(() => {
      expect(notebookSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          target_type: "year",
          target_year: 1389,
        }),
      );
    });
  });
});
