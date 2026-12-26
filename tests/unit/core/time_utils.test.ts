import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrTimestamp, getTimestamp } from "../../../src/utils/time_utils";

describe("time_utils", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the current epoch in milliseconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-02T03:04:05.678Z"));

    expect(getTimestamp()).toBe(new Date("2026-01-02T03:04:05.678Z").getTime());
  });

  it("formats a local timestamp as YYYY-MM-DD HH:mm:ss", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 2, 3, 4, 5));

    expect(getStrTimestamp()).toBe("2026-01-02 03:04:05");
  });
});
