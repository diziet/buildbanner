/** Derive a color from the commit SHA, so each deploy looks different. */

const MIN_LUMINANCE_DARK = 0.4;
const MAX_LUMINANCE_LIGHT = 0.5;

/** Convert a single sRGB channel (0–255) to linear RGB. */
function _toLinear(channel) {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Use the WCAG formula to compute relative luminance from r, g and b (0–255). */
function _luminance(r, g, b) {
  return 0.2126 * _toLinear(r) + 0.7152 * _toLinear(g) + 0.0722 * _toLinear(b);
}

/** Clamp a value to 0–255. */
function _clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/** Adjust the color channels to meet the dark theme's minimum luminance. */
function _adjustForDarkTheme(r, g, b) {
  const lum = _luminance(r, g, b);
  if (lum >= MIN_LUMINANCE_DARK) return { r, g, b };
  const factor = Math.min(Math.sqrt(MIN_LUMINANCE_DARK / Math.max(lum, 0.001)), 4);
  const base = Math.max(r, g, b) < 10 ? 80 : 0;
  return {
    r: _clamp(r * factor + base),
    g: _clamp(g * factor + base),
    b: _clamp(b * factor + base),
  };
}

/** Adjust the color channels to meet the light theme's maximum luminance. */
function _adjustForLightTheme(r, g, b) {
  const lum = _luminance(r, g, b);
  if (lum <= MAX_LUMINANCE_LIGHT) return { r, g, b };
  const factor = Math.sqrt(MAX_LUMINANCE_LIGHT / lum);
  return {
    r: _clamp(r * factor),
    g: _clamp(g * factor),
    b: _clamp(b * factor),
  };
}

/** Format r, g, b as a hex color string. */
function _toHex(r, g, b) {
  const hex = (v) => v.toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Derive a background color from the first 6 characters of a commit SHA.
 * Returns null when sha is not a string, is shorter than 6 characters, or does
 * not start with 6 hex digits.
 * @param {*} sha - The commit SHA.
 * @param {"dark"|"light"} theme - The banner theme; the color is adjusted to stay readable on it.
 * @returns {string|null} Hex color string or null.
 */
export function getShaColor(sha, theme = "dark") {
  if (!sha || typeof sha !== "string" || sha.length < 6) return null;

  const hexStr = sha.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(hexStr)) return null;

  const r = parseInt(hexStr.slice(0, 2), 16);
  const g = parseInt(hexStr.slice(2, 4), 16);
  const b = parseInt(hexStr.slice(4, 6), 16);

  const adjusted = theme === "light"
    ? _adjustForLightTheme(r, g, b)
    : _adjustForDarkTheme(r, g, b);

  return _toHex(adjusted.r, adjusted.g, adjusted.b);
}
