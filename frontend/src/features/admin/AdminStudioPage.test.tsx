import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import { AdminStudioPage } from "./AdminStudioPage";

vi.mock("leaflet", () => {
  const layerGroupMock = () => ({
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  });
  const mapMock = () => ({
    remove: vi.fn(),
    fitBounds: vi.fn(),
  });
  return {
    default: {
      map: vi.fn(mapMock),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      layerGroup: vi.fn(layerGroupMock),
      geoJSON: vi.fn(() => ({
        addTo: vi.fn().mockReturnThis(),
        getBounds: vi.fn(() => ({ isValid: () => true })),
      })),
    },
  };
});

describe("AdminStudioPage — Onay Kuyruğu, GeoJSON 5 MB Limiti ve Yönetim", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useToastStore.setState({ toasts: [] });
  });

  it("renders pending question preview and approves it", async () => {
    vi.spyOn(adminApi, "listPendingQuestions").mockResolvedValue({
      total: 1,
      page: 1,
      page_size: 20,
      items: [
        {
          id: "pq-1",
          prompt_text: "Malazgirt Savaşı hangi yılda yapılmıştır?",
          question_type: "mcq",
          year_from: 1071,
          year_to: 1071,
          state_id: null,
          event_id: null,
          difficulty: "easy",
          explanation: "1071 Malazgirt Zaferi Anadolu'nun kapılarını açtı.",
          status: "pending",
          review_note: null,
          created_by: "teacher-1",
          approved_by: null,
          created_at: "2026-12-26T00:00:00Z",
          updated_at: "2026-12-26T00:00:00Z",
          options: [
            {
              id: "opt-1",
              option_text: "1071",
              sort_order: 1,
              is_correct: true,
              feedback_text: null,
              metadata_json: null,
            },
            {
              id: "opt-2",
              option_text: "1176",
              sort_order: 2,
              is_correct: false,
              feedback_text: null,
              metadata_json: null,
            },
          ],
        },
      ],
    });

    const reviewSpy = vi.spyOn(adminApi, "reviewQuestion").mockResolvedValue({
      id: "pq-1",
      prompt_text: "Malazgirt Savaşı hangi yılda yapılmıştır?",
      question_type: "mcq",
      year_from: 1071,
      year_to: 1071,
      state_id: null,
      event_id: null,
      difficulty: "easy",
      explanation: null,
      status: "approved",
      review_note: null,
      created_by: "teacher-1",
      approved_by: "admin-1",
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
      options: [],
    });

    render(<AdminStudioPage />);

    expect(
      await screen.findByText("Malazgirt Savaşı hangi yılda yapılmıştır?"),
    ).toBeInTheDocument();
    expect(screen.getByText("1071")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Onayla ve Yayınla" }));

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith("pq-1", {
        decision: "approved",
        review_note: null,
      });
    });
  });

  it("blocks GeoJSON files larger than 5 MB on client-side before calling API", async () => {
    vi.spyOn(adminApi, "listPendingQuestions").mockResolvedValue({
      total: 0,
      page: 1,
      page_size: 20,
      items: [],
    });
    const validateSpy = vi.spyOn(adminApi, "validateBorder");

    render(<AdminStudioPage />);
    fireEvent.click(screen.getByRole("tab", { name: /GeoJSON Sınır Stüdyosu/i }));

    const fileInput = screen.getByLabelText("GeoJSON Dosyası Seç");
    const bigFile = new File(["{}"], "huge.geojson", { type: "application/geo+json" });
    Object.defineProperty(bigFile, "size", { value: 6 * 1024 * 1024 });

    fireEvent.change(fileInput, { target: { files: [bigFile] } });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Dosya boyutu 5 MB sınırını aşıyor",
    );
    expect(validateSpy).not.toHaveBeenCalled();
  });
});
