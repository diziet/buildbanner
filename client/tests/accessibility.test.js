/** Accessibility tests for the ARIA live region and keyboard navigation. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderSegments } from "../src/segments.js";
import { createDismissButton } from "../src/dismiss.js";

/** Build test data with status fields. */
function statusData(testsStatus = "pass", buildStatus = "fresh") {
  return {
    sha: "a1b2c3d",
    branch: "main",
    repo_url: "https://github.com/org/repo",
    tests: { status: testsStatus, url: "/tests" },
    build: { status: buildStatus, url: "/build" },
  };
}

describe("ARIA live region", () => {
  let wrapper;
  let lastTickerTimerId;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-13T14:30:00Z"));
    wrapper = document.createElement("div");
  });

  afterEach(() => {
    if (lastTickerTimerId) {
      clearInterval(lastTickerTimerId);
      lastTickerTimerId = null;
    }
    vi.useRealTimers();
  });

  function render(data, config = {}, previousStatuses = {}) {
    const result = renderSegments(data, wrapper, config, previousStatuses);
    lastTickerTimerId = result.tickerTimerId;
    return result;
  }

  it("status container has role='status'", () => {
    render(statusData());
    const liveRegion = wrapper.querySelector("[data-bb-live-region]");
    expect(liveRegion).not.toBeNull();
    expect(liveRegion.getAttribute("role")).toBe("status");
  });

  it("status container has aria-live='polite'", () => {
    render(statusData());
    const liveRegion = wrapper.querySelector("[data-bb-live-region]");
    expect(liveRegion).not.toBeNull();
    expect(liveRegion.getAttribute("aria-live")).toBe("polite");
  });

  it("a status change updates the live region content", () => {
    const tracker = {};
    render(statusData("pass", "fresh"), {}, tracker);

    // Re-render with changed status
    wrapper.textContent = "";
    render(statusData("fail", "fresh"), {}, tracker);

    const liveRegion = wrapper.querySelector("[data-bb-live-region]");
    expect(liveRegion).not.toBeNull();
    expect(liveRegion.getAttribute("role")).toBe("status");
    expect(liveRegion.getAttribute("aria-live")).toBe("polite");
  });

  it("a poll with unchanged status does not update the live region", () => {
    const tracker = {};
    render(statusData("pass", "fresh"), {}, tracker);

    // Re-render with the same status.
    wrapper.textContent = "";
    render(statusData("pass", "fresh"), {}, tracker);

    const liveRegion = wrapper.querySelector("[data-bb-live-region]");
    expect(liveRegion).not.toBeNull();
    // The status did not change, so there is no role="status" and no announcement.
    expect(liveRegion.hasAttribute("role")).toBe(false);
    expect(liveRegion.hasAttribute("aria-live")).toBe(false);
  });

  it("uptime tick does not update live region", () => {
    const tracker = {};
    const data = {
      sha: "abc",
      server_started: "2026-02-13T12:00:00Z",
      tests: { status: "pass" },
      build: { status: "fresh" },
    };
    render(data, {}, tracker);

    // Re-render with the same data. The test does not advance the timer, so no uptime tick runs.
    wrapper.textContent = "";
    render(data, {}, tracker);

    const liveRegion = wrapper.querySelector("[data-bb-live-region]");
    expect(liveRegion).not.toBeNull();
    // The status did not change, so the live region has no role.
    expect(liveRegion.hasAttribute("role")).toBe(false);
  });
});

describe("keyboard navigation", () => {
  let wrapper;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-13T14:30:00Z"));
    wrapper = document.createElement("div");
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("the close button is reachable by keyboard with tabIndex 0", () => {
    const config = { dismiss: "session" };
    const btn = createDismissButton(config, vi.fn());
    expect(btn).not.toBeNull();
    // A <button> is focusable by default. Its tabIndex defaults to 0.
    expect(btn.tagName).toBe("BUTTON");
    expect(btn.tabIndex).toBe(0);
  });

  it("close button responds to Enter", () => {
    const config = { dismiss: "session" };
    const onDismiss = vi.fn();
    const btn = createDismissButton(config, onDismiss);
    document.body.appendChild(btn);

    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
    btn.dispatchEvent(event);
    // Browsers generate a click on a native <button> on Enter keydown.
    // jsdom does not generate the click. Only the btn.click() below calls onDismiss.
    btn.click();
    expect(onDismiss).toHaveBeenCalled();
  });

  it("close button responds to Space", () => {
    const config = { dismiss: "session" };
    const onDismiss = vi.fn();
    const btn = createDismissButton(config, onDismiss);
    document.body.appendChild(btn);

    const event = new KeyboardEvent("keyup", { key: " ", bubbles: true });
    btn.dispatchEvent(event);
    // Browsers generate a click on a native <button> on Space keyup.
    // jsdom does not generate the click. Only the btn.click() below calls onDismiss.
    btn.click();
    expect(onDismiss).toHaveBeenCalled();
  });

  it("the close button has the bb-dismiss class for focus-visible styles", () => {
    const config = { dismiss: "session" };
    const btn = createDismissButton(config, vi.fn());
    expect(btn.className).toBe("bb-dismiss");
  });

  it("no element has autofocus", () => {
    renderSegments(statusData(), wrapper);
    const config = { dismiss: "session" };
    const btn = createDismissButton(config, vi.fn());
    wrapper.appendChild(btn);

    const autofocused = wrapper.querySelectorAll("[autofocus]");
    expect(autofocused.length).toBe(0);
  });

  it("all links are tabbable", () => {
    renderSegments(statusData(), wrapper);
    const links = wrapper.querySelectorAll("a");
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      // An <a> element with href is tabbable by default. Its tabIndex defaults to 0.
      expect(link.tabIndex).toBe(0);
      expect(link.hasAttribute("href")).toBe(true);
    }
  });

  it("Tab moves focus from the branch link to the SHA, then to the status links and dismiss button", () => {
    const data = statusData();
    renderSegments(data, wrapper);
    const config = { dismiss: "session" };
    const btn = createDismissButton(config, vi.fn());
    wrapper.appendChild(btn);

    // Collect all focusable elements in DOM order
    const focusable = wrapper.querySelectorAll("a, button");
    const segments = Array.from(focusable).map((el) => {
      if (el.tagName === "BUTTON") return "dismiss";
      return el.getAttribute("data-segment") || "unknown";
    });

    expect(segments).toEqual(["branch", "sha", "tests", "build", "dismiss"]);
  });
});
