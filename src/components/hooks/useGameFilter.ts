import {
  ALL_GAMES,
  FEATURED,
  FilterOption,
  conferenceOf,
  conferenceWithoutTeams,
  filterGames,
  listConferences,
  listFilterOptions,
} from "@/lib/gameFilter";
import { LeagueId, LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { writeLocalStore } from "@/lib/storage/localStore";
import { Game, StandingsGroup } from "@/types/api-contract";
import { useLocalStoreValue } from "./useLocalStoreValue";

export interface GameFilter {
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  apply: (games: Game[]) => Game[];
  // True while the picked conference's teams aren't known yet.
  isLoading: boolean;
}

const storageKey = (league: LeagueId) => `tallyo.gameFilter.${league}`;

// The filter picked for a league's games, remembered in this browser. Null for
// a league without one. Standings are undefined until they load.
export function useGameFilter(
  league: LeagueId,
  config: LeagueRuntimeConfig | null,
  games: Game[],
  standings: StandingsGroup[] | undefined,
  hasStandingsError: boolean,
): GameFilter | null {
  const picked = useLocalStoreValue(storageKey(league));
  const labels = config?.conferenceLabels;
  if (!labels) {
    return null;
  }
  const featured = config.featuredConferences;
  const defaultValue = featured ? FEATURED : ALL_GAMES;
  const saved = picked ?? defaultValue;

  // Until the standings load, a picked conference shows no games rather than
  // every game, and the featured games are only the Top 25's.
  const conference = conferenceOf(saved);
  const isLoading =
    (!!conference || saved === FEATURED) && !standings && !hasStandingsError;
  const conferences =
    isLoading && conference
      ? [conferenceWithoutTeams(conference, labels)]
      : listConferences(standings ?? [], labels, featured);
  const options = listFilterOptions(
    games,
    conferences,
    // Without the standings nobody knows which games those are.
    !!featured && (isLoading || !!standings),
  );
  // Nobody picked the default, so it gives way on a day with none of its games.
  const isDefaultEmpty =
    !picked &&
    !isLoading &&
    games.length > 0 &&
    filterGames(games, defaultValue, conferences).length === 0;
  // A saved filter that this week doesn't have shows every game, and is still
  // there for the next week.
  const value =
    !isDefaultEmpty && options.some((option) => option.value === saved)
      ? saved
      : ALL_GAMES;

  return {
    options,
    value,
    onChange: (next) =>
      writeLocalStore(storageKey(league), next === defaultValue ? null : next),
    apply: (all) => filterGames(all, value, conferences),
    isLoading,
  };
}
