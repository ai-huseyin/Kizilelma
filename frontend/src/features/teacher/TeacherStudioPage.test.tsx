import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { teacherApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import { TeacherStudioPage } from "./TeacherStudioPage";

vi.mock("./CoordinatePickerMap", () => ({
  CoordinatePickerMap: ({
    lat,
    lng,
    onChange,
  }: {
    lat: number | null;
    lng: number | null;
    toleranceKm: number;
    onChange: (lat: number, lng: number) => void;
  }) => (
    <div data-testid="coordinate-picker-map">
      <span>
        {lat},{lng}
      </span>
      <button type="button" onClick={() => onChange(39.9334, 32.8597)}>
        Ankara Seç
      </button>
    </div>
  ),
}));

describe("TeacherStudioPage — Soru Önerme, Sınıf Ödevi ve Raporlama", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useToastStore.setState({ toasts: [] });
  });

  it("validates teacher question form and submits map_click proposal", async () => {
    const proposeSpy = vi.spyOn(teacherApi, "proposeQuestion").mockResolvedValue({
      id: "q-1",
      prompt_text: "Osmanlı Devleti'nin başkenti İstanbul'u haritada işaretleyin.",
      question_type: "map_click",
      year_from: 1453,
      year_to: 1566,
      state_id: null,
      event_id: null,
      difficulty: "medium",
      explanation: null,
      status: "pending",
      review_note: null,
      created_at: "2026-12-26T00:00:00Z",
      options: [],
    });

    render(<TeacherStudioPage />);

    // Empty submit triggers validation error
    fireEvent.click(screen.getByRole("button", { name: "Soruyu Onaya Gönder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Soru metni en az 5 karakter olmalıdır.",
    );

    // Switch to map_click and pick coordinates
    fireEvent.change(screen.getByLabelText("Soru Tipi"), {
      target: { value: "map_click" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ankara Seç" }));

    fireEvent.change(screen.getByPlaceholderText(/1453 yılında/i), {
      target: { value: "Cumhuriyetin ilan edildiği başkenti haritada işaretleyin." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Soruyu Onaya Gönder" }));

    await waitFor(() => {
      expect(proposeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          question_type: "map_click",
          target_lat: 39.9334,
          target_lng: 32.8597,
        }),
      );
    });
  });

  it("lists proposed questions with review notes and creates classroom assignment with report", async () => {
    vi.spyOn(teacherApi, "listQuestions").mockResolvedValue({
      total: 1,
      items: [
        {
          id: "q-2",
          prompt_text: "1453 İstanbul Fethi hangi padişah döneminde gerçekleşti?",
          question_type: "mcq",
          year_from: 1453,
          year_to: 1453,
          state_id: null,
          event_id: null,
          difficulty: "easy",
          explanation: null,
          status: "rejected",
          review_note: "Kaynakça bilgisi eklenmelidir.",
          created_at: "2026-12-25T10:00:00Z",
          options: [],
        },
      ],
    });

    vi.spyOn(teacherApi, "listAssignments").mockResolvedValue({
      total: 0,
      items: [],
    });

    vi.spyOn(teacherApi, "createAssignment").mockResolvedValue({
      id: "a-1",
      teacher_id: "t-1",
      title: "Osmanlı Yükselme Ödevi",
      join_code: "OSM453",
      filter_json: null,
      question_ids: null,
      expires_at: null,
      is_active: true,
      created_at: "2026-12-26T00:00:00Z",
    });

    vi.spyOn(teacherApi, "getAssignmentReport").mockResolvedValue({
      assignment_id: "a-1",
      title: "Osmanlı Yükselme Ödevi",
      join_code: "OSM453",
      is_active: true,
      expires_at: null,
      total_attempts: 1,
      completed_attempts: 1,
      average_score_percent: 85,
      average_duration_seconds: 120,
      attempts: [
        {
          session_id: "s-1",
          student_name: "Ayşe Yılmaz",
          student_email: "ayse@example.com",
          total_questions: 10,
          correct_count: 8,
          score_percent: 85,
          duration_seconds: 120,
          completed_at: "2026-12-26T00:10:00Z",
        },
      ],
    });

    render(<TeacherStudioPage />);

    // Check proposed questions tab
    fireEvent.click(screen.getByRole("tab", { name: /Önerilen Sorular/i }));
    expect(await screen.findByText("Kaynakça bilgisi eklenmelidir.")).toBeInTheDocument();
    expect(screen.getAllByText("Reddedildi")).toHaveLength(2);

    // Check assignments tab
    fireEvent.click(screen.getByRole("tab", { name: /Sınıf Ödevleri/i }));
    fireEvent.change(screen.getByPlaceholderText(/11\. Sınıf Osmanlı/i), {
      target: { value: "Osmanlı Yükselme Ödevi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ödev ve Katılım Kodu Oluştur" }));

    expect(await screen.findByText("OSM453")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rapor" }));
    expect(await screen.findByText("Ayşe Yılmaz")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "CSV İndir" })).toBeInTheDocument();
  });
});
