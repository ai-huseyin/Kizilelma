import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mapApi, storyMapsApi } from "../../lib/api";
import type { MapGeoJSONFeatureCollection, StoryMapDetailResponse, StoryMapListResponse } from "../../types/api";
import { StoryMapsPage } from "./StoryMapsPage";

vi.mock("./StoryMapCanvas", () => ({
  StoryMapCanvas: ({ targetYear }: { targetYear: number }) => (
    <div data-testid="storymap-canvas">Harita Yılı: {targetYear}</div>
  ),
}));

const MOCK_LIST: StoryMapListResponse = {
  items: [
    {
      id: "sm-1",
      title: "Beylikten Cihan Devletine: 1299-1453",
      slug: "beylikten-cihan-devletine-1299-1453",
      subtitle: "Söğüt'ten İstanbul'un fethine uzanan dönüşüm.",
      era_label: "1299-1453",
      estimated_minutes: 6,
      step_count: 2,
    },
  ],
  total: 1,
};

const MOCK_DETAIL: StoryMapDetailResponse = {
  id: "sm-1",
  title: "Beylikten Cihan Devletine: 1299-1453",
  slug: "beylikten-cihan-devletine-1299-1453",
  subtitle: "Söğüt'ten İstanbul'un fethine uzanan dönüşüm.",
  era_label: "1299-1453",
  estimated_minutes: 6,
  steps: [
    {
      id: "step-1",
      step_order: 1,
      target_year: 1299,
      title: "Söğüt'te Bir Uç Beyliği",
      narration_md: "**Osman Gazi** Bithynia sınırında yeni bir merkez kurdu.<script>alert('xss')</script>",
      focus_state_id: "st-1",
      focus_event_id: null,
      camera_bbox_json: { west: 27.5, south: 38.8, east: 32.0, north: 41.2 },
    },
    {
      id: "step-2",
      step_order: 2,
      target_year: 1453,
      title: "İstanbul'un Fethi",
      narration_md: "**II. Mehmed** şehri fethederek imparatorluk çağını başlattı.",
      focus_state_id: "st-1",
      focus_event_id: "ev-1453",
      camera_bbox_json: { west: 26.0, south: 40.0, east: 30.5, north: 42.0 },
    },
  ],
};

const MOCK_SNAPSHOT: MapGeoJSONFeatureCollection = {
  type: "FeatureCollection",
  features: [],
  metadata: { year: 1299, zoom: 5 },
};

function renderStoryMaps(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/storymaps/*" element={<StoryMapsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StoryMapsPage — Tur Listesi, Adım Geçişi ve DOMPurify", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists published StoryMaps and navigates to player on click", async () => {
    vi.spyOn(storyMapsApi, "list").mockResolvedValue(MOCK_LIST);
    vi.spyOn(storyMapsApi, "getBySlug").mockResolvedValue(MOCK_DETAIL);
    vi.spyOn(mapApi, "getSnapshot").mockResolvedValue(MOCK_SNAPSHOT);

    const user = userEvent.setup();
    renderStoryMaps("/storymaps");

    expect(await screen.findByText("Beylikten Cihan Devletine: 1299-1453")).toBeInTheDocument();
    expect(screen.getByText("2 Adım")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Tura Başla/i }));
    expect(await screen.findByText("Söğüt'te Bir Uç Beyliği")).toBeInTheDocument();
  });

  it("synchronizes target_year on step change and strips XSS in narration_md", async () => {
    vi.spyOn(storyMapsApi, "getBySlug").mockResolvedValue(MOCK_DETAIL);
    const snapshotSpy = vi.spyOn(mapApi, "getSnapshot").mockResolvedValue(MOCK_SNAPSHOT);

    const user = userEvent.setup();
    renderStoryMaps("/storymaps/beylikten-cihan-devletine-1299-1453");

    expect(await screen.findByText("Söğüt'te Bir Uç Beyliği")).toBeInTheDocument();
    expect(screen.getByTestId("storymap-canvas")).toHaveTextContent("Harita Yılı: 1299");
    expect(document.querySelector("script")).toBeNull();

    await user.click(screen.getByRole("button", { name: /Sonraki Adım/i }));

    expect(await screen.findByText("İstanbul'un Fethi")).toBeInTheDocument();
    expect(screen.getByTestId("storymap-canvas")).toHaveTextContent("Harita Yılı: 1453");

    await waitFor(() => {
      expect(snapshotSpy).toHaveBeenCalledWith(
        expect.objectContaining({ year: 1453 }),
        expect.any(AbortSignal),
      );
    });
  });
});
