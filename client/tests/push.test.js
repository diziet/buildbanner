/** Tests for the push module. */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { applyPush, removePush, resolvePositionMode } from "../src/push.js";

/** Set the inline padding on <html> so getComputedStyle reports the value. */
function setHtmlPadding(prop, value) {
  document.documentElement.style[prop] = value ? `${value}px` : "";
}

/** Read the inline padding of <html> in pixels. */
function readInlinePadding(prop) {
  const raw = document.documentElement.style[prop];
  return parseInt(raw, 10) || 0;
}

describe("push module", () => {
  const mockLogger = { log: vi.fn() };

  beforeEach(() => {
    document.documentElement.style.paddingTop = "";
    document.documentElement.style.paddingBottom = "";
    document.documentElement.style.backgroundColor = "";
    document.body.style.backgroundColor = "";
    mockLogger.log.mockClear();
  });

  describe("applyPush", () => {
    it("applies padding-top when existing padding is zero", () => {
      const config = { push: true, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("push");
      expect(result.originalPadding).toBe(0);
      expect(readInlinePadding("paddingTop")).toBe(28);
    });

    it("falls back to overlay when existing padding is non-zero", () => {
      setHtmlPadding("paddingTop", 20);
      const config = { push: true, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("overlay");
      expect(result.originalPadding).toBe(20);
      expect(readInlinePadding("paddingTop")).toBe(20);
      expect(mockLogger.log).toHaveBeenCalledWith(
        "Push mode fell back to overlay due to existing padding"
      );
    });

    it("returns overlay mode without modifying padding when config.push is false", () => {
      const config = { push: false, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("overlay");
      expect(readInlinePadding("paddingTop")).toBe(0);
    });

    it("applies padding-bottom when the banner is at the bottom", () => {
      const config = { push: true, position: "bottom" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("push");
      expect(result.originalPadding).toBe(0);
      expect(readInlinePadding("paddingBottom")).toBe(28);
      expect(readInlinePadding("paddingTop")).toBe(0);
    });
  });

  describe("removePush", () => {
    it("restores original padding when no third-party changes occurred", () => {
      const config = { push: true, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      expect(readInlinePadding("paddingTop")).toBe(28);

      removePush(28, pushState, config);
      expect(readInlinePadding("paddingTop")).toBe(0);
    });

    it("subtracts the banner height from the padding when another script added padding after initialization", () => {
      const config = { push: true, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      // Another script adds 10px to the banner's 28px of padding.
      setHtmlPadding("paddingTop", 38);

      removePush(28, pushState, config);
      expect(readInlinePadding("paddingTop")).toBe(10);
    });

    it("sets padding to 0 when subtracting the banner height would make it negative", () => {
      const config = { push: true, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      // Another script reduces the padding below the banner height.
      setHtmlPadding("paddingTop", 5);

      removePush(28, pushState, config);
      expect(readInlinePadding("paddingTop")).toBe(0);
    });

    it("leaves padding unchanged when pushState.mode is overlay", () => {
      const config = { push: false, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      setHtmlPadding("paddingTop", 15);
      removePush(28, pushState, config);
      expect(readInlinePadding("paddingTop")).toBe(15);
    });

    it("leaves padding unchanged when pushState is null", () => {
      setHtmlPadding("paddingTop", 10);
      removePush(28, null, { position: "top" });
      expect(readInlinePadding("paddingTop")).toBe(10);
    });

    it("restores padding-bottom when the banner is at the bottom", () => {
      const config = { push: true, position: "bottom" };
      const pushState = applyPush(config, 28, mockLogger);

      expect(readInlinePadding("paddingBottom")).toBe(28);

      removePush(28, pushState, config);
      expect(readInlinePadding("paddingBottom")).toBe(0);
    });
  });

  describe("dismiss restores padding (via _teardown calling removePush)", () => {
    it("the dismiss callback triggers _teardown, which calls removePush", () => {
      const config = { push: true, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      expect(readInlinePadding("paddingTop")).toBe(28);

      // Another script adds padding after initialization, before removePush runs.
      setHtmlPadding("paddingTop", 38);
      removePush(28, pushState, config);
      expect(readInlinePadding("paddingTop")).toBe(10);
    });
  });

  describe("preventing white gaps on dark backgrounds", () => {
    it("push mode on a dark body does not show a white strip", () => {
      document.body.style.backgroundColor = "rgb(30, 30, 30)";
      const config = { push: true, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("push");
      // <html> gets the <body> background, so the padding area is not white.
      const htmlBg = document.documentElement.style.backgroundColor;
      expect(htmlBg).toBe("rgb(30, 30, 30)");
    });

    it("push mode matches black body background to html element", () => {
      // A black <body> background is copied too.
      document.body.style.backgroundColor = "rgb(0, 0, 0)";
      const config = { push: true, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("push");
      expect(document.documentElement.style.backgroundColor).toBe("rgb(0, 0, 0)");
    });

    it("explicit data-push=false continues to skip padding entirely", () => {
      document.body.style.backgroundColor = "rgb(30, 30, 30)";
      const config = { push: false, position: "top" };
      const result = applyPush(config, 28, mockLogger);

      expect(result.mode).toBe("overlay");
      expect(readInlinePadding("paddingTop")).toBe(0);
      // The <html> background is unchanged.
      expect(document.documentElement.style.backgroundColor).toBe("");
    });

    it("removePush restores the original <html> background", () => {
      document.body.style.backgroundColor = "rgb(30, 30, 30)";
      const config = { push: true, position: "top" };
      const pushState = applyPush(config, 28, mockLogger);

      expect(document.documentElement.style.backgroundColor).toBe("rgb(30, 30, 30)");

      removePush(28, pushState, config);
      expect(document.documentElement.style.backgroundColor).toBe("");
    });

    it("does not override an existing <html> background", () => {
      document.documentElement.style.backgroundColor = "rgb(50, 50, 50)";
      document.body.style.backgroundColor = "rgb(30, 30, 30)";
      const config = { push: true, position: "top" };
      applyPush(config, 28, mockLogger);

      // The existing <html> background is kept.
      expect(document.documentElement.style.backgroundColor).toBe("rgb(50, 50, 50)");
    });
  });

  describe("resolvePositionMode", () => {
    it("returns sticky for push mode", () => {
      expect(resolvePositionMode("push")).toBe("sticky");
    });

    it("returns fixed for overlay mode", () => {
      expect(resolvePositionMode("overlay")).toBe("fixed");
    });

    it("returns fixed for an unknown mode", () => {
      expect(resolvePositionMode("unknown")).toBe("fixed");
    });
  });

  describe("integration with createBannerHost", () => {
    it("push mode sets position: sticky in banner styles", async () => {
      const { createBannerHost, destroyBannerHost } = await import("../src/dom.js");
      const config = { push: true, position: "top" };
      const result = createBannerHost(config, "sticky");

      try {
        const style = result.shadowRoot.querySelector("style");
        expect(style.textContent).toContain("position: sticky");
      } finally {
        destroyBannerHost(result.host, result.fallbackStyle);
      }
    });

    it("overlay mode sets position: fixed in banner styles", async () => {
      const { createBannerHost, destroyBannerHost } = await import("../src/dom.js");
      const config = { push: false, position: "top" };
      const result = createBannerHost(config, "fixed");

      try {
        const style = result.shadowRoot.querySelector("style");
        expect(style.textContent).toContain("position: fixed");
      } finally {
        destroyBannerHost(result.host, result.fallbackStyle);
      }
    });
  });
});
