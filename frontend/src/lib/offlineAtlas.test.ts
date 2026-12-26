import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapApi } from "./api";
import {
  downloadOfflineAtlas,
  getOfflineAtlasMeta,
  getOfflineSnapshot,
} from "./offlineAtlas";

describe("offlineAtlas — Çevrimdışı Atlas İndirme", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads critical years and reports progress without errors even when IndexedDB is absent", async () => {
    const spy = vi.spyOn(mapApi, "getSnapshot").mockImplementation(async ({ year }) => ({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: `event-${year}`,
          geometry: { type: "Point", coordinates: [29.0, 41.0] },
          properties: {
            feature_kind: "event",
            event_id: `event-${year}`,
            slug: `event-${year}`,
            title: `Olay ${year}`,
            event_year: year,
            event_date_label: `${year}`,
            event_type: "battle",
            summary: `Özet ${year}`,
            importance_level: 5,
          },
        },
      ],
      metadata: {
        year,
        zoom: 5,
        tolerance: 0.05,
        window: 0,
      },
    }));

    const steps: number[] = [];
    const meta = await downloadOfflineAtlas([1299, 1453], 5, (p) => {
      steps.push(p.currentYear);
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(steps).toEqual([1299, 1453]);
    expect(meta.years).toEqual([1299, 1453]);
    expect(meta.featureCount).toBe(2);
    expect(meta.bytesEstimate).toBeGreaterThan(0);

    // Graceful null return in jsdom without indexedDB
    expect(await getOfflineSnapshot(1453, 5, true)).toBeNull();
    expect(await getOfflineAtlasMeta()).toBeNull();
  });
});
