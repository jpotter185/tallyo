import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { scorigamiUrl } from "@/lib/api/client";
import { FirstGames } from "@/lib/scorigami/games";

const REFRESH_MS = 5 * 60 * 1000;
// Opening or closing a card asks again, and the list seldom changes.
const REUSE_MS = 60 * 1000;

// Every final score so far, with the game that had it first. All cards share one
// request, and nothing loads for a null league. Only a live game needs to hear
// about the scores of games that end meanwhile.
export function useFirstGames(league: string | null, isLive: boolean) {
  return useSWR<FirstGames>(league && scorigamiUrl(league), fetcher, {
    refreshInterval: isLive ? REFRESH_MS : 0,
    dedupingInterval: REUSE_MS,
  });
}
