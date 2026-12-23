/** Tests for lifecycle methods: refresh, update, and Symbol guard finalization. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mockResponse } from "./helpers.js";

describe("BuildBanner lifecycle", () => {
  let BuildBanner;
  let mockFetch;

  const DEFAULT_DATA = {
    sha: "a1b2c3d",
    branch: "main",
    custom: { model: "gpt-4", region: "us-east" },
  };

  beforeEach(async () => {
    document.body.innerHTML = "";
    document.head.querySelectorAll("style").forEach((s) => s.remove());
    window[Symbol.for("buildbanner")] = null;

    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);

    vi.resetModules();
    const mod = await import("../src/main.js");
    BuildBanner = mod.default;
  });

  afterEach(() => {
    try {
      BuildBanner.destroy();
    } catch {
      /* ignore */
    }
    window[Symbol.for("buildbanner")] = null;
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  /** Initialize the banner with the given data. */
  async function initBanner(data = DEFAULT_DATA) {
    mockFetch.mockResolvedValue(mockResponse(data));
    await BuildBanner.init({ endpoint: "/buildbanner.json" });
  }

  /** Return the banner host element. */
  function getHost() {
    return document.querySelector("[data-testid='buildbanner']");
  }

  /** Return the text of a segment inside the shadow DOM. */
  function segmentText(host, name) {
    return host.shadowRoot.querySelector(`[data-segment='${name}']`).textContent;
  }

  it("refresh() fetches the data again and updates the segments", async () => {
    await initBanner();
    expect(segmentText(getHost(), "sha")).toBe("a1b2c3d");

    mockFetch.mockResolvedValue(mockResponse({ sha: "newsha1", branch: "dev" }));
    await BuildBanner.refresh();

    expect(segmentText(getHost(), "sha")).toBe("newsha1");
    expect(segmentText(getHost(), "branch")).toBe("dev");
  });

  it("refresh() retains the previous data when the endpoint request fails", async () => {
    await initBanner();

    vi.spyOn(console, "debug").mockImplementation(() => {});
    mockFetch.mockResolvedValue(mockResponse(null, { status: 500 }));
    await BuildBanner.refresh();

    expect(segmentText(getHost(), "sha")).toBe("a1b2c3d");
  });

  it("update({ custom: { model: 'new' } }) merges the new model into the current state", async () => {
    await initBanner();

    BuildBanner.update({ custom: { model: "new" } });

    expect(segmentText(getHost(), "custom-model")).toBe("new");
    expect(segmentText(getHost(), "custom-region")).toBe("us-east");
  });

  it("update() renders the banner again without fetching data", async () => {
    await initBanner();
    mockFetch.mockClear();

    BuildBanner.update({ branch: "feature" });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(segmentText(getHost(), "branch")).toBe("feature");
  });

  it("update() merges partial custom data into the existing custom map", async () => {
    await initBanner();

    BuildBanner.update({ custom: { newkey: "val" } });

    expect(segmentText(getHost(), "custom-model")).toBe("gpt-4");
    expect(segmentText(getHost(), "custom-region")).toBe("us-east");
    expect(segmentText(getHost(), "custom-newkey")).toBe("val");
  });

  it("update() renders the status dots again when status fields change", async () => {
    const dataWithStatus = {
      sha: "abc1234",
      branch: "main",
      tests: { status: "pass", summary: "100 passed" },
    };
    await initBanner(dataWithStatus);

    expect(segmentText(getHost(), "tests")).toContain("100 passed");

    BuildBanner.update({ tests: { status: "fail", summary: "3 failed" } });
    expect(segmentText(getHost(), "tests")).toContain("3 failed");
  });

  it("methods have no effect and throw no errors after destroy()", async () => {
    await initBanner();
    BuildBanner.destroy();

    expect(() => BuildBanner.update({ sha: "x" })).not.toThrow();
    await expect(BuildBanner.refresh()).resolves.toBeUndefined();
    expect(BuildBanner.isVisible()).toBe(false);
    expect(() => BuildBanner.destroy()).not.toThrow();
  });

  it("init() creates a new instance after destroy()", async () => {
    await initBanner();
    BuildBanner.destroy();
    expect(getHost()).toBeNull();

    mockFetch.mockResolvedValue(mockResponse({ sha: "newsha2", branch: "feat" }));
    await BuildBanner.init({ endpoint: "/buildbanner.json" });

    expect(getHost()).not.toBeNull();
    expect(segmentText(getHost(), "sha")).toBe("newsha2");
    expect(BuildBanner.isVisible()).toBe(true);
  });

  it("update() merges data while polling is active", async () => {
    const data = { sha: "poll123", branch: "main" };
    mockFetch.mockResolvedValue(mockResponse(data));
    await BuildBanner.init({ endpoint: "/buildbanner.json", poll: 30 });

    BuildBanner.update({ branch: "updated-branch" });

    expect(segmentText(getHost(), "branch")).toBe("updated-branch");
    expect(segmentText(getHost(), "sha")).toBe("poll123");
  });

  it("refresh() has no effect after destroy()", async () => {
    await initBanner();
    BuildBanner.destroy();
    mockFetch.mockClear();

    await BuildBanner.refresh();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(getHost()).toBeNull();
  });
});
