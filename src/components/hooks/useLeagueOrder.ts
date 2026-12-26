import { useSyncExternalStore } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { contextUrl, currentGamesUrl } from "@/lib/api/client";
import { LeagueId, LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import {
  LeagueOrderPrefs,
  applySavedOrder,
  hasGameDayNear,
  hasGameNear,
  orderLeagues,
  parseLeagueIdList,
  parseLeagueOrderPrefs,
} from "@/lib/leagues/leagueOrder";
import {
  readLocalStore,
  subscribeToLocalStore,
  writeLocalStore,
} from "@/lib/storage/localStore";
import { Game } from "@/types/api-contract";

const PREFS_KEY = "tallyo.leagueOrder";
// The last in-season result, so a return visit shows the right order before
// the fresh check comes back.
const IN_SEASON_CACHE_KEY = "tallyo.inSeasonLeagues";

function useLocalStoreValue(key: string): string | null {
  return useSyncExternalStore(
    subscribeToLocalStore,
    () => readLocalStore(key),
    // The server has no storage, so the first render matches the default order.
    () => null,
  );
}

async function isLeagueInSeason(
  league: LeagueRuntimeConfig,
  timeZone: string,
  now: Date,
): Promise<boolean> {
  try {
    if (league.contextMode === "date") {
      const dates: unknown = await fetcher(
        contextUrl(league.id, "date", timeZone),
      );
      return Array.isArray(dates) && hasGameDayNear(dates as string[], now);
    }
    const games: unknown = await fetcher(currentGamesUrl(league.id, timeZone));
    return Array.isArray(games) && hasGameNear(games as Game[], now);
  } catch {
    // If the check fails, leave the league in the front group rather than
    // pushing it to the end on a guess.
    return true;
  }
}

// Ids of leagues with a game within a week either way: daily leagues from
// their list of game days, weekly leagues from this week's games. Null until
// the first answer arrives (or is read from the last visit).
function useInSeasonLeagueIds(
  leagues: LeagueRuntimeConfig[],
): Set<LeagueId> | null {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cached = parseLeagueIdList(useLocalStoreValue(IN_SEASON_CACHE_KEY));
  const { data } = useSWR<LeagueId[]>(
    leagues.length > 0
      ? [
          "in-season-leagues",
          timeZone,
          // Sorted so the key is the same whichever order the config
          // arrives in (fallback list first, then the backend's).
          ...leagues
            .map((league) => `${league.id}:${league.contextMode}`)
            .sort(),
        ]
      : null,
    async () => {
      const now = new Date();
      const results = await Promise.all(
        leagues.map((league) => isLeagueInSeason(league, timeZone, now)),
      );
      const ids = leagues
        .filter((_, index) => results[index])
        .map((league) => league.id);
      writeLocalStore(IN_SEASON_CACHE_KEY, JSON.stringify(ids));
      return ids;
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 10 * 60 * 1000,
    },
  );
  const ids = data ?? cached;
  return ids ? new Set(ids) : null;
}

export interface LeagueOrder {
  // The order to show the leagues in.
  ordered: LeagueRuntimeConfig[];
  // The person's own order (or the default), before in-season leagues move up.
  savedOrder: LeagueRuntimeConfig[];
  inSeasonIds: Set<LeagueId> | null;
  prefs: LeagueOrderPrefs;
  hasSavedPrefs: boolean;
  setPrefs: (prefs: LeagueOrderPrefs) => void;
  resetPrefs: () => void;
}

// Pass every league from the config (not a filtered list) so the header and
// the dashboard share one in-season check; filter the result afterwards.
export function useLeagueOrder(leagues: LeagueRuntimeConfig[]): LeagueOrder {
  const rawPrefs = useLocalStoreValue(PREFS_KEY);
  const prefs = parseLeagueOrderPrefs(rawPrefs);
  const inSeasonIds = useInSeasonLeagueIds(leagues);

  return {
    ordered: orderLeagues(leagues, prefs, inSeasonIds),
    savedOrder: applySavedOrder(leagues, prefs.order),
    inSeasonIds,
    prefs,
    hasSavedPrefs: rawPrefs !== null,
    setPrefs: (next) => writeLocalStore(PREFS_KEY, JSON.stringify(next)),
    resetPrefs: () => writeLocalStore(PREFS_KEY, null),
  };
}
