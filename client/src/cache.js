/** Read, write and validate the banner cache in localStorage (data-cache). */

const CACHE_KEY_PREFIX = "buildbanner_cache";
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Storage key for one endpoint, so two endpoints never share an entry. */
function _storageKey(endpoint) {
  return `${CACHE_KEY_PREFIX}:${endpoint}`;
}

/** True when a test write to localStorage succeeds. */
function _isStorageAvailable() {
  try {
    const key = "__bb_test__";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Return true if the entry matches this endpoint, has the expected fields and is at most
 * CACHE_MAX_AGE_MS old. Reject entries with a future timestamp.
 */
function _isValidCache(entry, endpoint) {
  if (!entry || typeof entry !== "object") return false;
  if (entry.endpoint !== endpoint) return false;
  if (typeof entry.sha !== "string") return false;
  if (!entry.data || typeof entry.data !== "object") return false;
  if (typeof entry.timestamp !== "number") return false;

  const age = Date.now() - entry.timestamp;
  if (age > CACHE_MAX_AGE_MS || age < 0) return false;

  return true;
}

/**
 * Read the endpoint's cached banner data from localStorage.
 * Return the entry if it is valid. Otherwise, return null.
 */
export function readCache(endpoint) {
  if (!_isStorageAvailable()) return null;

  try {
    const raw = localStorage.getItem(_storageKey(endpoint));
    if (!raw) return null;

    const entry = JSON.parse(raw);
    if (!_isValidCache(entry, endpoint)) return null;

    return entry;
  } catch {
    return null;
  }
}

/**
 * Check whether the endpoint has a valid, unexpired cache entry.
 * The client checks at script parse time to determine whether to render immediately.
 */
export function hasCacheEntry(endpoint) {
  return readCache(endpoint) !== null;
}

/**
 * Write banner data to the localStorage cache.
 * If localStorage is unavailable, skip the write silently.
 */
export function writeCache(endpoint, data, theme) {
  if (!_isStorageAvailable()) return;

  try {
    const entry = {
      endpoint,
      sha: data.sha || "",
      data,
      theme,
      timestamp: Date.now(),
    };
    localStorage.setItem(_storageKey(endpoint), JSON.stringify(entry));
  } catch {
    // Quota exceeded or another storage error: skip the write; the banner works without the cache.
  }
}
