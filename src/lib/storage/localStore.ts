// A tiny localStorage store for useSyncExternalStore. Values are kept as raw
// strings so snapshots compare by value, and every write notifies the
// components on this page as well as other tabs (through the storage event).

const listeners = new Set<() => void>();

export function subscribeToLocalStore(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readLocalStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage can be blocked (private browsing, strict privacy settings).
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
  } catch {
    // Same as above: without storage, the choice just isn't remembered.
  }
  listeners.forEach((listener) => listener());
}
