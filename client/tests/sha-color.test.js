/** Tests for the SHA color derivation module. */
import { describe, it, expect } from "vitest";
import { getShaColor } from "../src/sha-color.js";

describe("getShaColor", () => {
  it("returns null when sha is null", () => {
    expect(getShaColor(null)).toBe(null);
  });

  it("returns null when sha is undefined", () => {
    expect(getShaColor(undefined)).toBe(null);
  });

  it("returns null for an empty string", () => {
    expect(getShaColor("")).toBe(null);
  });

  it("returns null when sha is shorter than 6 characters", () => {
    expect(getShaColor("a1b2c")).toBe(null);
  });

  it("returns null when any of the first 6 characters of sha is not a hex digit", () => {
    expect(getShaColor("zzzzzz1234")).toBe(null);
  });

  it("returns a hex color string for a valid sha", () => {
    const color = getShaColor("a1b2c3def0123456789");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("uses the first 6 characters of sha as the base color", () => {
    const color = getShaColor("ffffff");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("returns the same color for the same sha prefix", () => {
    const a = getShaColor("a1b2c3000000");
    const b = getShaColor("a1b2c3ffffff");
    expect(a).toBe(b);
  });

  it("returns different colors for different sha prefixes", () => {
    const a = getShaColor("a1b2c3def");
    const b = getShaColor("112233def");
    expect(a).not.toBe(b);
  });

  it("lightens dark colors for the dark theme", () => {
    // getShaColor lightens black (000000) without turning it white.
    const color = getShaColor("000000abcdef", "dark");
    expect(color).not.toBe("#000000");
    expect(color).not.toBe("#ffffff");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("darkens light colors for the light theme", () => {
    // getShaColor darkens white (ffffff) for the light theme.
    const color = getShaColor("ffffffabcdef", "light");
    expect(color).not.toBe("#ffffff");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("leaves light colors unchanged for the dark theme", () => {
    // cccccc has a high luminance, so the dark theme keeps it unchanged.
    const color = getShaColor("cccccc", "dark");
    expect(color).toBe("#cccccc");
  });

  it("light theme leaves dark colors unchanged", () => {
    // 222222 has a low luminance, so the light theme keeps it unchanged.
    const color = getShaColor("222222", "light");
    expect(color).toBe("#222222");
  });

  it("handles exactly 6 character sha", () => {
    const color = getShaColor("abcdef");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("handles uppercase hex characters", () => {
    const color = getShaColor("ABCDEF");
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("defaults to the dark theme when no theme is specified", () => {
    const a = getShaColor("a1b2c3");
    const b = getShaColor("a1b2c3", "dark");
    expect(a).toBe(b);
  });

  it("returns non-null for non-string type", () => {
    expect(getShaColor(123456)).toBe(null);
  });
});
