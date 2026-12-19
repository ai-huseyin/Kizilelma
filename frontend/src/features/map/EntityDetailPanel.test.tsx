import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useMapStore } from "../../stores/mapStore";
import type { StateDetailResponse } from "../../types/api";
import { CompareOverlay } from "./CompareOverlay";
import { EntityDetailPanel } from "./EntityDetailPanel";

const MOCK_STATE_DETAIL: StateDetailResponse = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Osmanlı İmparatorluğu",
  slug: "osmanli-imparatorlugu",
  short_summary: "Anadolu ve Balkanlar merkezli imparatorluk.",
  full_description:
    "**İstanbul'un Fethi** ile imparatorluk aşamasına geçti.\n<script>alert('xss')</script>",
  capital_name: "Konstantiniyye",
  founding_year: 1299,
  dissolution_year: 1922,
  color_hex: "#8B2635",
  region_tag: "Anadolu & Balkanlar",
  queried_year: 1453,
  active_ruler: {
    id: "ruler-mehmed-2",
    name: "II. Mehmed",
    title: "Fatih Sultan Mehmed",
    reign_start_year: 1451,
    reign_end_year: 1481,
    biography_summary: "1453 yılında İstanbul'u fetheden Osmanlı padişahı.",
    portrait_note: null,
  },
  rulers: [
    {
      id: "ruler-osman-1",
      name: "Osman Gazi",
      title: "Bey",
      reign_start_year: 1299,
      reign_end_year: 1326,
      biography_summary: null,
      portrait_note: null,
    },
    {
      id: "ruler-mehmed-2",
      name: "II. Mehmed",
      title: "Fatih Sultan Mehmed",
      reign_start_year: 1451,
      reign_end_year: 1481,
      biography_summary: "1453 yılında İstanbul'u fetheden Osmanlı padişahı.",
      portrait_note: null,
    },
  ],
  events: [
    {
      id: "event-1453",
      title: "İstanbul'un Fethi",
      slug: "istanbulun-fethi-1453",
      event_year: 1453,
      event_date_label: "29 Mayıs 1453",
      event_type: "battle",
      involvement_role: "victor",
      importance_level: 5,
    },
  ],
};

function renderPanel() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <EntityDetailPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("EntityDetailPanel & CompareOverlay — Drawer/Sheet, DOMPurify ve Kıyaslama Perdesi", () => {
  beforeEach(() => {
    useMapStore.getState().resetMapState();
    useAuthStore.getState().clearSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders state detail with active ruler, ruler chronology, sanitized markdown, and 3-stage bottom sheet controls", async () => {
    const user = userEvent.setup();
    vi.spyOn(mapApi, "getStateDetail").mockResolvedValue(MOCK_STATE_DETAIL);

    useMapStore.getState().setYear(1453);
    useMapStore.getState().selectState("osmanli-imparatorlugu");

    renderPanel();

    expect(
      await screen.findByRole("heading", { name: "Osmanlı İmparatorluğu" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Konstantiniyye/i)).toBeInTheDocument();
    expect(screen.getByText(/Fatih Sultan Mehmed/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Osman Gazi/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Deftere Kaydet/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Bu Devletten Quiz Başlat/i })).toBeInTheDocument();

    // DOMPurify strips <script> tags completely
    const panel = screen.getByTestId("entity-detail-panel");
    expect(panel.innerHTML).not.toContain("<script>");
    expect(panel.innerHTML).not.toContain("alert('xss')");

    // Mobile 3-stage sheet: summary -> full -> closed
    expect(panel).toHaveAttribute("data-sheet-stage", "summary");
    await user.click(screen.getByRole("button", { name: /Paneli tam ekran aç/i }));
    expect(panel).toHaveAttribute("data-sheet-stage", "full");

    await user.click(screen.getByRole("button", { name: /Paneli özet boyutuna indir/i }));
    expect(panel).toHaveAttribute("data-sheet-stage", "summary");

    const closeButtons = screen.getAllByRole("button", { name: /Bilgi panelini kapat/i });
    await user.click(closeButtons[0]!);
    expect(screen.queryByTestId("entity-detail-panel")).not.toBeInTheDocument();
  });

  it("renders CompareOverlay curtain slider and area diff badge when compareYear is set", async () => {
    useMapStore.getState().setYear(1453);
    useMapStore.getState().setCompareYear(1526);

    render(
      <CompareOverlay
        summary={{
          newly_founded: ["Safevî Devleti"],
          dissolved: ["Bizans İmparatorluğu"],
          persisting: ["Osmanlı İmparatorluğu"],
          total_area_a_km2: 900000,
          total_area_b_km2: 1450000,
          total_area_diff_km2: 550000,
          state_changes: [],
        }}
      />,
    );

    expect(screen.getByTestId("compare-overlay")).toBeInTheDocument();
    expect(screen.getByTestId("compare-summary-badge")).toHaveTextContent("+550.000 km²");
    expect(screen.getByRole("slider", { name: /Dönem kıyaslama perdesi/i })).toHaveAttribute(
      "aria-valuenow",
      "50",
    );
  });
});
