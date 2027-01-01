import { useEffect, useRef } from "react";
import { isFinalGame } from "@/lib/gameStatus";

// What an open game shows stops refreshing once the game is final, and the
// status can get here before the last plays do, so this loads it once more when
// the status changes.
export function useReloadWhenFinal(
  gameStatus: string | undefined,
  isShown: boolean,
  reload: () => unknown,
) {
  const isFinal = isFinalGame(gameStatus);
  const wasFinal = useRef(isFinal);
  useEffect(() => {
    if (isShown && isFinal && !wasFinal.current) {
      void reload();
    }
    wasFinal.current = isFinal;
  }, [isShown, isFinal, reload]);
}
