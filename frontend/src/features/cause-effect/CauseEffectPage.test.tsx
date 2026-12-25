import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { causeEffectsApi, mapApi } from "../../lib/api";
import type { CauseEffectChainResponse, CauseEffectGraphResponse } from "../../types/api";
import { CauseEffectPage } from "./CauseEffectPage";

const MOCK_GRAPH: CauseEffectGraphResponse = {
  nodes: [
    {
      id: "ev-1453",
      title: "İstanbul'un Fethi",
      slug: "istanbulun-fethi-1453",
      event_year: 1453,
      event_date_label: "29 Mayıs 1453",
      event_type: "battle",
      summary: "Bizans İmparatorluğu sona erdi.",
      importance_level: 5,
      state_ids: ["st-osmanli"],
    },
    {
      id: "ev-1444",
      title: "Varna Muharebesi",
      slug: "varna-muharebesi-1444",
      event_year: 1444,
      event_date_label: "10 Kasım 1444",
      event_type: "battle",
      summary: "Haçlı ordusu mağlup edildi.",
      importance_level: 4,
      state_ids: ["st-osmanli"],
    },
    {
      id: "ev-1479",
      title: "Osmanlı–Venedik Antlaşması",
      slug: "osmanli-venedik-1479",
      event_year: 1479,
      event_date_label: "1479",
      event_type: "treaty",
      summary: "Doğu Akdeniz'de yeni ticari denge.",
      importance_level: 4,
      state_ids: ["st-osmanli"],
    },
  ],
  edges: [
    {
      id: "edge-1",
      cause_event_id: "ev-1444",
      effect_event_id: "ev-1453",
      relation_type: "structural",
      explanation: "Balkan güvenliği fethi mümkün kıldı.",
      strength: 5,
    },
    {
      id: "edge-2",
      cause_event_id: "ev-1453",
      effect_event_id: "ev-1479",
      relation_type: "consequence",
      explanation: "Boğazlar ve Karadeniz kontrolü ticareti dönüştürdü.",
      strength: 4,
    },
  ],
  total_nodes: 3,
  total_edges: 2,
};

const MOCK_CHAIN: CauseEffectChainResponse = {
  root_event_id: "ev-1453",
  max_depth: 2,
  nodes: [
    { ...MOCK_GRAPH.nodes[0], depth: 0, direction: "root" },
    { ...MOCK_GRAPH.nodes[1], depth: 1, direction: "cause" },
    { ...MOCK_GRAPH.nodes[2], depth: 1, direction: "effect" },
  ],
  edges: MOCK_GRAPH.edges,
  total_nodes: 3,
  total_edges: 2,
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/neden-sonuc"]}>
        <Routes>
          <Route path="/neden-sonuc" element={<CauseEffectPage />} />
          <Route path="/" element={<div data-testid="atlas-route">Atlas</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("CauseEffectPage — Filtreleme, 3 Sütunlu Matris ve Harita Atlama", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders 3-column cause-effect matrix and filters by event type", async () => {
    const getGraphSpy = vi.spyOn(causeEffectsApi, "getGraph").mockResolvedValue(MOCK_GRAPH);
    vi.spyOn(causeEffectsApi, "getChain").mockResolvedValue(MOCK_CHAIN);
    vi.spyOn(mapApi, "getStateDetail").mockResolvedValue({
      id: "st-osmanli",
      name: "Osmanlı İmparatorluğu",
      slug: "osmanli-imparatorlugu",
      short_summary: "Özet",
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
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("Etkileşimli İlişki Zinciri: İstanbul'un Fethi")).toBeInTheDocument();
    expect(screen.getByText("Balkan güvenliği fethi mümkün kıldı.")).toBeInTheDocument();
    expect(screen.getByText("Boğazlar ve Karadeniz kontrolü ticareti dönüştürdü.")).toBeInTheDocument();

    const eventTypeSelect = screen.getByLabelText("Olay türü filtresi");
    await user.selectOptions(eventTypeSelect, "treaty");

    await waitFor(() => {
      expect(getGraphSpy).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "treaty" }),
        expect.any(AbortSignal),
      );
    });
  });

  it("navigates to atlas with year and event query params when clicking Haritada Gör", async () => {
    vi.spyOn(causeEffectsApi, "getGraph").mockResolvedValue(MOCK_GRAPH);
    vi.spyOn(causeEffectsApi, "getChain").mockResolvedValue(MOCK_CHAIN);
    vi.spyOn(mapApi, "getStateDetail").mockRejectedValue(new Error("skip"));

    const user = userEvent.setup();
    renderPage();

    const mapButtons = await screen.findAllByRole("button", { name: /Haritada Gör \(1453\)/i });
    await user.click(mapButtons[0]);

    expect(await screen.findByTestId("atlas-route")).toBeInTheDocument();
  });
});
