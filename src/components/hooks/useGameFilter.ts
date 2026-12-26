import {
  ALL_GAMES,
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
  const saved = useLocalStoreValue(storageKey(league)) ?? ALL_GAMES;
  const labels = config?.conferenceLabels;
  if (!labels) {
    return null;
  }

  // Until the standings load, a picked conference shows no games rather than
  // every game.
  const picked = conferenceOf(saved);
  const isLoading = !!picked && !standings && !hasStandingsError;
  const conferences = isLoading
    ? [conferenceWithoutTeams(picked, labels)]
    : listConferences(standings ?? [], labels);
  const options = listFilterOptions(games, conferences);
  // A saved filter that this week doesn't have shows every game, and is still
  // there for the next week.
  const value = options.some((option) => option.value === saved)
    ? saved
    : ALL_GAMES;

  return {
    options,
    value,
    onChange: (next) =>
      writeLocalStore(storageKey(league), next === ALL_GAMES ? null : next),
    apply: (all) => filterGames(all, value, conferences),
    isLoading,
  };
}
