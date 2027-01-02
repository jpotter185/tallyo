import { useState } from "react";
import {
  ALL_GAMES,
  FilterOption,
  filterGames,
  resolveFilter,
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
  // For this visit, until something else is picked. What's remembered stays.
  opensOnAllGames: boolean,
): GameFilter | null {
  const remembered = useLocalStoreValue(storageKey(league));
  const [hasPicked, setHasPicked] = useState(false);
  const labels = config?.conferenceLabels;
  if (!labels) {
    return null;
  }
  const { value, defaultValue, options, conferences, isLoading } =
    resolveFilter(
      opensOnAllGames && !hasPicked ? ALL_GAMES : remembered,
      games,
      standings,
      hasStandingsError,
      labels,
      config.featuredConferences,
    );

  return {
    options,
    value,
    onChange: (next) => {
      setHasPicked(true);
      writeLocalStore(storageKey(league), next === defaultValue ? null : next);
    },
    apply: (all) => filterGames(all, value, conferences),
    isLoading,
  };
}
