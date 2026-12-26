import { useSyncExternalStore } from "react";
import {
  readLocalStore,
  subscribeToLocalStore,
} from "@/lib/storage/localStore";

export function useLocalStoreValue(key: string): string | null {
  return useSyncExternalStore(
    subscribeToLocalStore,
    () => readLocalStore(key),
    // The server has no storage, so the first render matches the default.
    () => null,
  );
}
