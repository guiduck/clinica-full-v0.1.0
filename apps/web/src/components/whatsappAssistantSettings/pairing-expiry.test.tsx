import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePairingExpiry } from "./use-pairing-expiry";

describe("pairing code expiry", () => {
  afterEach(() => vi.useRealTimers());

  it("expires while the modal is left open and accepts a newly generated expiry", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T15:00:00Z"));
    const { result, rerender } = renderHook(({ expiry }) => usePairingExpiry(expiry), { initialProps: { expiry: "2026-12-02T15:10:00Z" } });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(10 * 60_000));
    expect(result.current).toBe(true);
    rerender({ expiry: "2026-12-02T15:20:00Z" });
    expect(result.current).toBe(false);
  });

  it("immediately recognizes an already expired code", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T15:10:00Z"));
    const { result } = renderHook(() => usePairingExpiry("2026-12-02T15:09:00Z"));
    expect(result.current).toBe(true);
  });
});
