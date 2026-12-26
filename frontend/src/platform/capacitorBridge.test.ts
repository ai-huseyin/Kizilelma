import { describe, expect, it, vi } from "vitest";
import {
  consumeTopBackOverlay,
  registerBackOverlayHandler,
} from "./capacitorBridge";

describe("capacitorBridge — Android Geri Tuşu Yığını", () => {
  it("runs overlay handlers in LIFO order and stops after the top overlay closes", () => {
    const first = vi.fn(() => true);
    const second = vi.fn(() => true);

    const unregisterFirst = registerBackOverlayHandler(first);
    const unregisterSecond = registerBackOverlayHandler(second);

    expect(consumeTopBackOverlay()).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();

    unregisterSecond();
    expect(consumeTopBackOverlay()).toBe(true);
    expect(first).toHaveBeenCalledTimes(1);

    unregisterFirst();
    expect(consumeTopBackOverlay()).toBe(false);
  });
});
