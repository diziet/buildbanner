/** Tests for polling module with exponential backoff and visibility awareness. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("polling module", () => {
  let startPolling;
  let stopPolling;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const mod = await import("../src/polling.js");
    startPolling = mod.startPolling;
    stopPolling = mod.stopPolling;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("polls at the configured interval", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    expect(fetchFn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("a successful poll resets the polling interval", async () => {
    let callCount = 0;
    const fetchFn = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount <= 2) return Promise.resolve(null);
      return Promise.resolve({ sha: "abc1234" });
    });
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    // The first poll fails after 10 seconds. The interval increases to 20 seconds.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // The second poll fails 20 seconds later. The interval increases to 40 seconds.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    // The third poll succeeds 40 seconds later. The interval resets to 10 seconds.
    await vi.advanceTimersByTimeAsync(40_000);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(onData).toHaveBeenCalledTimes(1);

    // The fourth poll runs 10 seconds later at the reset interval.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it("a failed poll doubles the polling interval", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    // The first poll runs after 10 seconds.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // The interval doubles, so the next poll runs 20 seconds later.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(onData).not.toHaveBeenCalled();
  });

  it("backoff limits the polling interval to 300 seconds", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 100 };

    startPolling(config, fetchFn, onData, null);

    // 100s -> 200s -> 300s (capped)
    await vi.advanceTimersByTimeAsync(100_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(200_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    // Capped at 300, not 400.
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchFn).toHaveBeenCalledTimes(3);

    // Still 300
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it("polling pauses and sends no requests while the tab is hidden", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    // Advance the clock by several polling intervals.
    await vi.advanceTimersByTimeAsync(50_000);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("polling fetches data immediately when the tab becomes visible", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    // With 0 ms advanced, fetchFn and onData have each been called once.
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenCalledTimes(1);
  });

  it("polling resumes at the normal interval when the tab becomes visible", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    // Immediate fetch resolves
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // The next poll runs after the normal interval of 10 s.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("a visibility change alone does not reset backoff when the endpoint still fails", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 10 };

    startPolling(config, fetchFn, onData, null);

    // The first poll fails, so the interval increases to 20 s.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Hidden, then visible: the immediate fetch fails again.
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    await vi.advanceTimersByTimeAsync(0);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    // The second failure increases the interval to 40 s instead of resetting it to 10 s.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(2); // No new fetch at 10 s.

    await vi.advanceTimersByTimeAsync(30_000);
    expect(fetchFn).toHaveBeenCalledTimes(3); // fires at 40s
  });

  it("stopPolling clears the timer", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    const state = startPolling(config, fetchFn, onData, null);
    stopPolling(state);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("stopPolling removes the visibility listener", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ sha: "abc1234" });
    const onData = vi.fn();
    const config = { poll: 10 };

    const state = startPolling(config, fetchFn, onData, null);
    stopPolling(state);

    // After stopPolling, a visibility change triggers no fetch.
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    await vi.advanceTimersByTimeAsync(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("poll=0 means no polling started", () => {
    const fetchFn = vi.fn();
    const onData = vi.fn();
    const config = { poll: 0 };

    const state = startPolling(config, fetchFn, onData, null);
    expect(state).toBeNull();
  });

  it("poll update calls onData with new data", async () => {
    const newData = { sha: "new1234", branch: "main" };
    const fetchFn = vi.fn().mockResolvedValue(newData);
    const onData = vi.fn();
    const config = { poll: 5 };

    startPolling(config, fetchFn, onData, null);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(onData).toHaveBeenCalledWith(newData);
  });

  it("failed poll does not call onData", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 5 };

    startPolling(config, fetchFn, onData, null);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(onData).not.toHaveBeenCalled();
  });

  it("a failed poll leaves the banner and its content in the DOM without flicker", async () => {
    const banner = document.createElement("div");
    banner.setAttribute("data-testid", "buildbanner");
    banner.textContent = "existing content";
    document.body.appendChild(banner);

    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 5 };

    startPolling(config, fetchFn, onData, null);

    await vi.advanceTimersByTimeAsync(5_000);

    // The banner and its content are still in the DOM.
    const found = document.querySelector("[data-testid='buildbanner']");
    expect(found).not.toBeNull();
    expect(found.textContent).toBe("existing content");

    document.body.removeChild(banner);
  });

  it("consecutive failures double the polling interval from N to 2N to 4N", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);
    const onData = vi.fn();
    const config = { poll: 5 };

    const state = startPolling(config, fetchFn, onData, null);

    // The first poll fails after 5 s, so the interval increases to 10 s.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(state.currentInterval).toBe(10);

    // The second poll fails 10 s later, so the interval increases to 20 s.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(state.currentInterval).toBe(20);

    // The third poll fails 20 s later, so the interval increases to 40 s.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(state.currentInterval).toBe(40);
  });

  it("a successful poll after backoff restores the original interval", async () => {
    let callCount = 0;
    const fetchFn = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount <= 2) return Promise.resolve(null);
      return Promise.resolve({ sha: "abc1234" });
    });
    const onData = vi.fn();
    const config = { poll: 5 };

    const state = startPolling(config, fetchFn, onData, null);

    // Fail twice: 5s -> 10s -> 20s
    await vi.advanceTimersByTimeAsync(5_000);
    expect(state.currentInterval).toBe(10);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state.currentInterval).toBe(20);

    // The third call succeeds, and the interval resets to 5 s.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(state.currentInterval).toBe(5);
    expect(onData).toHaveBeenCalledTimes(1);
  });
});
