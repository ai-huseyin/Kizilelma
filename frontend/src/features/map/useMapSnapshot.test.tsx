import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapApi } from "../../lib/api";
import type { MapGeoJSONFeatureCollection } from "../../types/api";
import {
  clearSnapshotCache,
  getNeighborCriticalYears,
  useMapSnapshot,
} from "./useMapSnapshot";

function makeSnapshot(year: number): MapGeoJSONFeatureCollection {
  return {
    type: "FeatureCollection",
    features: [],
    metadata: { year, zoom: 5 },
  };
}

describe("useMapSnapshot — AbortController, Önbellek ve Komşu Kritik Yıl Prefetch", () => {
  beforeEach(() => {
    clearSnapshotCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes immediate previous and next critical years for prefetch", () => {
    expect(getNeighborCriticalYears(1453)).toEqual([1402, 1517]);
    expect(getNeighborCriticalYears(1200)).toEqual([1243]);
    expect(getNeighborCriticalYears(1700)).toEqual([1699]);
  });

  it("aborts in-flight snapshot requests when year changes rapidly", async () => {
    const capturedSignals: AbortSignal[] = [];
    vi.spyOn(mapApi, "getSnapshot").mockImplementation((query, signal) => {
      if (signal) capturedSignals.push(signal);
      return new Promise((resolve) => {
        window.setTimeout(() => resolve(makeSnapshot(query.year)), 60);
      });
    });

    const { rerender, result } = renderHook(
      ({ year }) => useMapSnapshot({ year, zoom: 5, debounceMs: 10 }),
      { initialProps: { year: 1453 } },
    );

    // Wait briefly so first request starts, then change year before it finishes
    await new Promise((r) => window.setTimeout(r, 25));
    rerender({ year: 1526 });

    await waitFor(() => {
      expect(result.current.snapshot?.metadata.year).toBe(1526);
    });

    expect(capturedSignals.length).toBeGreaterThanOrEqual(2);
    expect(capturedSignals[0]?.aborted).toBe(true);
  });

  it("serves cached years immediately without extra network calls and prefetches adjacent critical years", async () => {
    const spy = vi
      .spyOn(mapApi, "getSnapshot")
      .mockImplementation(async (query) => makeSnapshot(query.year));

    const { rerender, result } = renderHook(
      ({ year }) => useMapSnapshot({ year, zoom: 5, debounceMs: 5 }),
      { initialProps: { year: 1453 } },
    );

    await waitFor(() => {
      expect(result.current.snapshot?.metadata.year).toBe(1453);
    });

    // Wait for background prefetch of neighbors (1402 and 1517)
    await waitFor(
      () => {
        const requestedYears = spy.mock.calls.map((call) => call[0].year);
        expect(requestedYears).toContain(1402);
        expect(requestedYears).toContain(1517);
      },
      { timeout: 1500 },
    );

    const callsBeforeSwitch = spy.mock.calls.length;

    // Switching to prefetched year 1517 resolves synchronously from cache (<100ms, 0 new calls)
    rerender({ year: 1517 });
    expect(result.current.snapshot?.metadata.year).toBe(1517);
    expect(result.current.fromCache).toBe(true);
    expect(spy.mock.calls.length).toBe(callsBeforeSwitch);
  });
});
