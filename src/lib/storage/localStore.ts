// A tiny localStorage store for useSyncExternalStore. Values are kept as raw
// strings so snapshots compare by value, and every write notifies the
// components on this page as well as other tabs (through the storage event).
//
// Storage can be blocked (some private-browsing modes and in-app browsers).
// Then values live in memory instead, so choices still work for the visit and
// are just forgotten on reload.

const listeners = new Set<() => void>();
const memoryFallback = new Map<string, string | null>();

export function subscribeToLocalStore(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readLocalStore(key: string): string | null {
  if (memoryFallback.has(key)) {
    return memoryFallback.get(key) ?? null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalStore(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    memoryFallback.delete(key);
  } catch {
    memoryFallback.set(key, value);
  }
  listeners.forEach((listener) => listener());
}
