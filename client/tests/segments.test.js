/** Tests for the segment rendering module. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderSegments } from "../src/segments.js";

/** Return the data-segment values in DOM order. */
function getSegmentOrder(wrapper) {
  const elements = wrapper.querySelectorAll("[data-segment]");
  return Array.from(elements).map((el) => el.getAttribute("data-segment"));
}

/** Build test data with all fields. */
function fullData() {
  return {
    app_name: "my-app",
    environment: "staging",
    branch: "main",
    sha: "a1b2c3d",
    commit_date: "2026-02-13T14:25:00Z",
    server_started: "2026-02-13T12:00:00Z",
    deployed_at: "2026-02-13T10:00:00Z",
    tests: { status: "pass", summary: "1.1M passed", url: "/api/tests" },
    build: { status: "fresh", summary: "built 2m ago", url: "/api/build" },
    port: 8001,
    custom: { region: "us-east-1", workers: "4 active" },
  };
}

describe("renderSegments", () => {
  let wrapper;
  let lastTickerTimerId = null;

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

  /** Render the data and store the uptime ticker ID for cleanup. */
  function render(data) {
    const result = renderSegments(data, wrapper);
    lastTickerTimerId = result.tickerTimerId;
    return result;
  }

  it("renders all segments in canonical order when all fields are present", () => {
    render(fullData());
    const order = getSegmentOrder(wrapper);
    expect(order).toEqual([
      "app-name",
      "environment",
      "branch",
      "sha",
      "commit-date",
      "uptime",
      "deploy-age",
      "tests",
      "build",
      "port",
      "custom-region",
      "custom-workers",
    ]);
  });

  it("each segment has correct data-segment attribute", () => {
    render(fullData());
    const expected = [
      "app-name", "environment", "branch", "sha", "commit-date",
      "uptime", "deploy-age", "tests", "build", "port",
      "custom-region", "custom-workers",
    ];
    for (const name of expected) {
      expect(wrapper.querySelector(`[data-segment='${name}']`)).not.toBeNull();
    }
  });

  it("data-segment values appear in canonical segment order", () => {
    render(fullData());
    const order = getSegmentOrder(wrapper);
    const canonical = [
      "app-name", "environment", "branch", "sha", "commit-date",
      "uptime", "deploy-age", "tests", "build", "port",
    ];

    for (let i = 0; i < canonical.length - 1; i++) {
      expect(order.indexOf(canonical[i])).toBeLessThan(
        order.indexOf(canonical[i + 1]),
      );
    }
  });

  it("renders only branch and sha when the data contains only sha and branch", () => {
    render({ sha: "abc1234", branch: "dev" });
    expect(getSegmentOrder(wrapper)).toEqual(["branch", "sha"]);
  });

  it("skips missing optional fields without creating empty spans", () => {
    render({ sha: "abc1234" });
    expect(getSegmentOrder(wrapper)).toEqual(["sha"]);
    const segments = wrapper.querySelectorAll("[data-segment]");
    for (const seg of segments) {
      expect(seg.textContent).not.toBe("");
    }
  });

  it.each([
    ["HEAD", "branch = 'HEAD'"],
    [null, "branch = null"],
    ["", "branch = ''"],
  ])("branch hidden when value is %s (%s)", (branch) => {
    render({ sha: "abc", branch });
    expect(wrapper.querySelector("[data-segment='branch']")).toBeNull();
  });

  it("valid branch is shown", () => {
    render({ sha: "abc", branch: "feature/login" });
    const el = wrapper.querySelector("[data-segment='branch']");
    expect(el).not.toBeNull();
    expect(el.textContent).toBe("feature/login");
  });

  it("commit_date is converted to local time", () => {
    render({ sha: "abc", commit_date: "2026-02-13T14:25:00Z" });
    const el = wrapper.querySelector("[data-segment='commit-date']");
    expect(el).not.toBeNull();
    expect(el.textContent).not.toBe("2026-02-13T14:25:00Z");
    expect(el.textContent.length).toBeGreaterThan(0);
  });

  it("uses formatUptime to format server_started as an uptime string", () => {
    render({ sha: "abc", server_started: "2026-02-13T12:00:00Z" });
    const el = wrapper.querySelector("[data-segment='uptime']");
    expect(el).not.toBeNull();
    expect(el.textContent).toBe("up 2h 30m");
  });

  it("uses formatDeployAge to format deployed_at as a deploy-age string", () => {
    render({ sha: "abc", deployed_at: "2026-02-13T10:00:00Z" });
    const el = wrapper.querySelector("[data-segment='deploy-age']");
    expect(el).not.toBeNull();
    expect(el.textContent).toBe("deployed 4h 30m ago");
  });

  it("renders uptime and deploy-age when both server_started and deployed_at are present", () => {
    render({
      sha: "abc",
      server_started: "2026-02-13T12:00:00Z",
      deployed_at: "2026-02-13T10:00:00Z",
    });
    expect(wrapper.querySelector("[data-segment='uptime']")).not.toBeNull();
    expect(wrapper.querySelector("[data-segment='deploy-age']")).not.toBeNull();
  });

  it("renders neither uptime nor deploy-age when both server_started and deployed_at are absent", () => {
    render({ sha: "abc" });
    expect(wrapper.querySelector("[data-segment='uptime']")).toBeNull();
    expect(wrapper.querySelector("[data-segment='deploy-age']")).toBeNull();
  });

  it.each([
    ["pass", "tests", "\u{1F7E2}"],
    ["fresh", "build", "\u{1F7E2}"],
    ["fail", "tests", "\u{1F534}"],
    ["stale", "build", "\u{1F534}"],
    ["running", "tests", "\u{1F7E1}"],
    ["building", "build", "\u{1F7E1}"],
    ["idle", "tests", "\u26AA"],
    ["unknown-thing", "tests", "\u26AA"],
  ])("status dot for %s on %s segment is correct", (status, field, dot) => {
    const data = { sha: "abc", [field]: { status } };
    render(data);
    const el = wrapper.querySelector(`[data-segment='${field}']`);
    expect(el.textContent).toContain(dot);
  });

  it.each(["tests", "build"])(
    "%s.url present makes segment a clickable <a>",
    (field) => {
      const statusVal = field === "tests" ? "pass" : "fresh";
      const data = { sha: "abc", [field]: { status: statusVal, url: `/api/${field}` } };
      render(data);
      const el = wrapper.querySelector(`[data-segment='${field}']`);
      expect(el.tagName).toBe("A");
      expect(el.getAttribute("target")).toBe("_blank");
      expect(el.getAttribute("rel")).toBe("noopener");
      expect(el.href).toContain(`/api/${field}`);
    },
  );

  it.each(["tests", "build"])(
    "%s.url absent makes segment a <span>",
    (field) => {
      const statusVal = field === "tests" ? "pass" : "fresh";
      const data = { sha: "abc", [field]: { status: statusVal } };
      render(data);
      const el = wrapper.querySelector(`[data-segment='${field}']`);
      expect(el.tagName).toBe("SPAN");
    },
  );

  it("javascript: URL in tests.url falls back to <span>", () => {
    render({
      sha: "abc",
      tests: { status: "pass", url: "javascript:alert(1)" },
    });
    const el = wrapper.querySelector("[data-segment='tests']");
    expect(el.tagName).toBe("SPAN");
  });

  it("custom fields render in alphabetical key order", () => {
    render({
      sha: "abc",
      custom: { zulu: "last", alpha: "first", mike: "middle" },
    });
    const customSegments = getSegmentOrder(wrapper).filter((s) =>
      s.startsWith("custom-"),
    );
    expect(customSegments).toEqual([
      "custom-alpha",
      "custom-mike",
      "custom-zulu",
    ]);
  });

  it("each custom field has a data-segment value of custom- followed by its key", () => {
    render({ sha: "abc", custom: { region: "us-east-1" } });
    const el = wrapper.querySelector("[data-segment='custom-region']");
    expect(el).not.toBeNull();
    expect(el.textContent).toBe("us-east-1");
  });

  it("non-string custom values are ignored", () => {
    render({
      sha: "abc",
      custom: { valid: "yes", number: 42, bool: true, obj: {} },
    });
    const customSegments = getSegmentOrder(wrapper).filter((s) =>
      s.startsWith("custom-"),
    );
    expect(customSegments).toEqual(["custom-valid"]);
  });

  it("empty custom object produces no custom segments", () => {
    render({ sha: "abc", custom: {} });
    const customSegments = getSegmentOrder(wrapper).filter((s) =>
      s.startsWith("custom-"),
    );
    expect(customSegments).toEqual([]);
  });

  it("uses textContent to render XSS markup in the branch value as text", () => {
    const xss = '<script>alert("xss")</script>';
    render({ sha: "abc", branch: xss });
    const el = wrapper.querySelector("[data-segment='branch']");
    expect(el.textContent).toBe(xss);
    expect(el.innerHTML).not.toContain("<script>");
  });

  it("uses textContent to render XSS markup in custom values as text", () => {
    const xss = '<img onerror="alert(1)" src=x>';
    render({ sha: "abc", custom: { evil: xss } });
    const el = wrapper.querySelector("[data-segment='custom-evil']");
    expect(el.textContent).toBe(xss);
    expect(el.innerHTML).not.toContain("<img");
  });

  it("the tests segment shows a dot and the summary text when a summary is present", () => {
    render({ sha: "abc", tests: { status: "pass", summary: "1.1M passed" } });
    const el = wrapper.querySelector("[data-segment='tests']");
    expect(el.textContent).toBe("\u{1F7E2} 1.1M passed");
  });

  it("the build segment shows a dot and the summary text when a summary is present", () => {
    render({ sha: "abc", build: { status: "fresh", summary: "built 2m ago" } });
    const el = wrapper.querySelector("[data-segment='build']");
    expect(el.textContent).toBe("\u{1F7E2} built 2m ago");
  });

  it("renderSegments adds the bb-sha-color class to the sha segment and returns shaColor when shaColor is auto", () => {
    const { shaColor } = renderSegments({ sha: "a1b2c3d", sha_full: "a1b2c3d4e5f6" }, wrapper, { shaColor: "auto" });
    const el = wrapper.querySelector("[data-segment='sha']");
    expect(el.classList.contains("bb-sha-color")).toBe(true);
    expect(shaColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("the sha segment has no bb-sha-color class when shaColor is off", () => {
    const { shaColor } = renderSegments({ sha: "a1b2c3d", sha_full: "a1b2c3d4e5f6" }, wrapper, { shaColor: "off" });
    const el = wrapper.querySelector("[data-segment='sha']");
    expect(el.classList.contains("bb-sha-color")).toBe(false);
    expect(shaColor).toBe(null);
  });

  it("derives the sha color from sha_full", () => {
    const { shaColor } = renderSegments({ sha: "a1b2c3d", sha_full: "ffaabb1234567890" }, wrapper, { shaColor: "auto" });
    expect(shaColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("adjusts the sha color for the light theme", () => {
    const { shaColor } = renderSegments({ sha: "a1b2c3d", sha_full: "a1b2c3d4e5f6" }, wrapper, { shaColor: "auto", theme: "light" });
    const el = wrapper.querySelector("[data-segment='sha']");
    expect(el.classList.contains("bb-sha-color")).toBe(true);
    expect(shaColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("uses matchMedia to resolve the auto theme for the sha color", () => {
    const original = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q.includes("light"), media: q });
    const { shaColor: lightColor } = renderSegments(
      { sha: "a1b2c3d", sha_full: "a1b2c3d4e5f6" }, wrapper, { shaColor: "auto", theme: "auto" },
    );
    expect(lightColor).toMatch(/^#[0-9a-f]{6}$/);
    window.matchMedia = original;
  });

  it("sha color not applied when sha too short for color derivation", () => {
    const { shaColor } = renderSegments({ sha: "abc" }, wrapper, { shaColor: "auto" });
    const el = wrapper.querySelector("[data-segment='sha']");
    expect(el.classList.contains("bb-sha-color")).toBe(false);
    expect(shaColor).toBe(null);
  });

  it("no inline style attribute on sha element (CSP safety)", () => {
    renderSegments({ sha: "a1b2c3d", sha_full: "a1b2c3d4e5f6" }, wrapper, { shaColor: "auto" });
    const el = wrapper.querySelector("[data-segment='sha']");
    expect(el.getAttribute("style")).toBe(null);
  });
});
