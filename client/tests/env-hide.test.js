/** Tests for the env-hide module. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { shouldHide } from "../src/env-hide.js";
import { mockResponse } from "./helpers.js";

describe("shouldHide", () => {
  it("returns true when the environment matches an entry in the list", () => {
    expect(shouldHide(["production"], "production")).toBe(true);
  });

  it("returns false when the environment does not match any entry", () => {
    expect(shouldHide(["production"], "staging")).toBe(false);
  });

  it("matches case-insensitively", () => {
    expect(shouldHide(["production"], "Production")).toBe(true);
    expect(shouldHide(["Production"], "production")).toBe(true);
    expect(shouldHide(["PRODUCTION"], "production")).toBe(true);
  });

  it("returns true for each listed environment and false for an unlisted environment", () => {
    const list = ["production", "staging"];
    expect(shouldHide(list, "production")).toBe(true);
    expect(shouldHide(list, "staging")).toBe(true);
    expect(shouldHide(list, "development")).toBe(false);
  });

  it("returns false when the environment in the response is undefined", () => {
    expect(shouldHide(["production"], undefined)).toBe(false);
  });

  it("returns false when the environment in the response is null", () => {
    expect(shouldHide(["production"], null)).toBe(false);
  });

  it("returns false when envHideList is null", () => {
    expect(shouldHide(null, "production")).toBe(false);
  });

  it("returns false when envHideList is an empty array", () => {
    expect(shouldHide([], "production")).toBe(false);
  });

  it("returns false when envHideList is a plain string instead of an array", () => {
    expect(shouldHide("production", "production")).toBe(false);
  });
});

describe("env-hide integration", () => {
  let BuildBanner;
  let mockFetch;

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

  it("hides the banner when the response environment matches an entry in env-hide", async () => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    const payload = { sha: "a1b2c3d", branch: "main", environment: "production" };
    mockFetch.mockResolvedValue(mockResponse(payload));

    await BuildBanner.init({
      endpoint: "/buildbanner.json",
      envHide: ["production"],
    });

    const host = document.querySelector("[data-testid='buildbanner']");
    expect(host).toBeNull();
  });

  it("shows the banner when the response environment matches no entry in env-hide", async () => {
    const payload = { sha: "a1b2c3d", branch: "main", environment: "staging" };
    mockFetch.mockResolvedValue(mockResponse(payload));

    await BuildBanner.init({
      endpoint: "/buildbanner.json",
      envHide: ["production"],
    });

    const host = document.querySelector("[data-testid='buildbanner']");
    expect(host).not.toBeNull();
  });

  it("shows the banner when envHide is not configured", async () => {
    const payload = { sha: "a1b2c3d", branch: "main", environment: "production" };
    mockFetch.mockResolvedValue(mockResponse(payload));

    await BuildBanner.init({ endpoint: "/buildbanner.json" });

    const host = document.querySelector("[data-testid='buildbanner']");
    expect(host).not.toBeNull();
  });

  it("logs a debug message when env-hide hides the banner", async () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const payload = { sha: "a1b2c3d", branch: "main", environment: "production" };
    mockFetch.mockResolvedValue(mockResponse(payload));

    await BuildBanner.init({
      endpoint: "/buildbanner.json",
      envHide: ["production"],
    });

    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringContaining("Banner hidden"),
    );
    debugSpy.mockRestore();
  });

  it("logs a debug message when envHide is configured but the response lacks environment", async () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const payload = { sha: "a1b2c3d", branch: "main" };
    mockFetch.mockResolvedValue(mockResponse(payload));

    await BuildBanner.init({
      endpoint: "/buildbanner.json",
      envHide: ["production"],
    });

    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringContaining("no environment field"),
    );
    debugSpy.mockRestore();
  });
});
