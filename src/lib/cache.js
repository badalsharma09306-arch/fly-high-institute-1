/**
 * Lightweight client-side TTL cache with explicit prefix invalidation.
 * Used to make page transitions feel instant while ensuring financial mutations
 * immediately invalidate any cached balances or reports.
 */
const store = new Map();

export function getCached(key, maxAgeMs = 30000) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > maxAgeMs) {
    store.delete(key);
    return null;
  }
  return entry.data;
}

export function setCached(key, data) {
  store.set(key, { data, timestamp: Date.now() });
}

export function invalidateCache(key) {
  store.delete(key);
}

export function invalidatePrefix(prefix) {
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      store.delete(k);
    }
  }
}

export function clearAllCache() {
  store.clear();
}
