import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMapStore } from "../../stores/mapStore";
import { TimelineBar } from "./TimelineBar";

describe("TimelineBar — Oynatma, Hız, Kritik İşaretçiler ve Klavye Kısayolları", () => {
  beforeEach(() => {
    useMapStore.getState().resetMapState();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders active year, steps via buttons, and jumps on critical marker click", async () => {
    const user = userEvent.setup();
    render(<TimelineBar />);

    expect(screen.getByTestId("timeline-active-year")).toHaveTextContent("1453");

    await user.click(screen.getByRole("button", { name: "Bir yıl ileri" }));
    expect(screen.getByTestId("timeline-active-year")).toHaveTextContent("1454");

    await user.click(screen.getByRole("button", { name: "Bir yıl geri" }));
    expect(screen.getByTestId("timeline-active-year")).toHaveTextContent("1453");

    await user.click(screen.getByRole("button", { name: /1299:/i }));
    expect(screen.getByTestId("timeline-active-year")).toHaveTextContent("1299");
  });

  it("supports keyboard shortcuts: Space toggles playback, ArrowLeft/Right steps year, Esc clears selection", () => {
    useMapStore.getState().selectState("osmanli-imparatorlugu");
    render(<TimelineBar />);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(useMapStore.getState().year).toBe(1454);

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(useMapStore.getState().year).toBe(1453);

    fireEvent.keyDown(window, { key: "ArrowRight", shiftKey: true });
    expect(useMapStore.getState().year).toBe(1463);

    fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(useMapStore.getState().isPlaying).toBe(true);

    fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(useMapStore.getState().isPlaying).toBe(false);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(useMapStore.getState().selectedStateSlug).toBeNull();
  });

  it("advances year automatically during playback according to selected speed (1x / 2x / 5x)", () => {
    vi.useFakeTimers();
    useMapStore.getState().setYear(1450);
    render(<TimelineBar />);

    fireEvent.click(screen.getByRole("button", { name: "5x" }));
    expect(useMapStore.getState().playbackSpeed).toBe(5);

    fireEvent.click(screen.getByRole("button", { name: /Zaman çizelgesini oynat/i }));
    expect(useMapStore.getState().isPlaying).toBe(true);

    act(() => {
      vi.advanceTimersByTime(180 * 3);
    });

    expect(useMapStore.getState().year).toBe(1453);
  });
});
