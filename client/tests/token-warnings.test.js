/** Tests for the console warnings the client logs about data-token. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { checkTokenWarnings } from "../src/token-warnings.js";

const VALID_TOKEN = "abcdefghijklmnopqrstuvwxyz";
const SHORT_TOKEN_MSG = "shorter than 16 characters";
const PUBLIC_ORIGIN_MSG = "public-facing origin";

describe("checkTokenWarnings", () => {
  let warnSpy;
  const originalLocation = window.location;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    Object.defineProperty(window, "location", {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  /** Stub window.location with the given protocol and hostname. */
  function stubLocation(protocol, hostname) {
    Object.defineProperty(window, "location", {
      value: { protocol, hostname },
      writable: true,
      configurable: true,
    });
  }

  it("calls console.warn when the token has fewer than 16 characters", () => {
    stubLocation("http:", "localhost");
    checkTokenWarnings({ token: "abc123" });

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(SHORT_TOKEN_MSG),
    );
  });

  it("issues the short-token warning when the token is an empty string", () => {
    stubLocation("http:", "localhost");
    checkTokenWarnings({ token: "" });

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(SHORT_TOKEN_MSG),
    );
  });

  it("long token (>= 16 chars) does not trigger short-token warning", () => {
    stubLocation("http:", "localhost");
    checkTokenWarnings({ token: "abcdefghijklmnop" });

    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining(SHORT_TOKEN_MSG),
    );
  });

  it("HTTPS public hostname with token triggers public warning", () => {
    stubLocation("https:", "myapp.example.com");
    checkTokenWarnings({ token: VALID_TOKEN });

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(PUBLIC_ORIGIN_MSG),
    );
  });

  it.each([
    "localhost",
    "127.0.0.1",
    "[::1]",
    "myapp.local",
    "staging.internal",
    "foo.test",
    "10.0.1.5",
    "192.168.1.100",
    "172.16.0.1",
    "172.31.255.254",
  ])("%s does not trigger public warning", (hostname) => {
    stubLocation("https:", hostname);
    checkTokenWarnings({ token: VALID_TOKEN });

    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining(PUBLIC_ORIGIN_MSG),
    );
  });

  it("HTTP on public hostname does not trigger public warning", () => {
    stubLocation("http:", "myapp.example.com");
    checkTokenWarnings({ token: VALID_TOKEN });

    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining(PUBLIC_ORIGIN_MSG),
    );
  });

  it("issues no warnings when the token is null", () => {
    stubLocation("https:", "myapp.example.com");
    checkTokenWarnings({ token: null });

    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("issues no warnings when the token is undefined", () => {
    stubLocation("https:", "myapp.example.com");
    checkTokenWarnings({ token: undefined });

    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("both warnings fire simultaneously when applicable", () => {
    stubLocation("https:", "myapp.example.com");
    checkTokenWarnings({ token: "short" });

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(SHORT_TOKEN_MSG),
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(PUBLIC_ORIGIN_MSG),
    );
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it("calls console.warn directly without using the logger", () => {
    stubLocation("https:", "myapp.example.com");
    checkTokenWarnings({ token: "short" });

    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(checkTokenWarnings.length).toBe(1);
  });

  it("does not throw when reading window.location fails", () => {
    Object.defineProperty(window, "location", {
      get() { throw new Error("no location"); },
      configurable: true,
    });

    expect(() => checkTokenWarnings({ token: VALID_TOKEN })).not.toThrow();
  });
});
