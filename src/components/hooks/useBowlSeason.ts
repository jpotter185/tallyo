import { useState } from "react";
import { gameDayOf, getOpeningDay, listGameDays } from "@/lib/gameDays";
import { GameGroup, groupByRound, groupGames } from "@/lib/gameGroups";
import { PlayoffRound } from "@/lib/leagues/leagueConfig";
import { Game } from "@/types/api-contract";

export type BowlView = "day" | "playoff" | "all";

export interface BowlSeason {
  view: BowlView;
  setView: (view: BowlView) => void;
  hasPlayoff: boolean;
  // Days with games as ISO dates, oldest first.
  days: string[];
  day: string;
  setDay: (day: string) => void;
  // The games to show in the picked view.
  groups: GameGroup[];
  // The address of the last season that was browsed this way.
  url: string;
}

// Which games to show of a postseason that is all one week. The url tells one
// season from another. Games are empty until that season's have loaded. The season
// being played opens on today, and any other on its first day.
export function useBowlSeason(
  url: string,
  games: Game[],
  rounds: PlayoffRound[],
  isCurrent: boolean,
  // Narrows the list of all games. A day has few enough to show them all.
  filterAll: (games: Game[]) => Game[],
): BowlSeason {
  const [pickedView, setView] = useState<BowlView>("day");
  const [picked, setPicked] = useState({ url: "", day: "" });

  const days = listGameDays(games);
  const needsDay = picked.url !== url || !days.includes(picked.day);
  const openingDay = !needsDay
    ? undefined
    : isCurrent
      ? getOpeningDay(games)
      : days[0];
  // Picked once, when a season's games first load, so the page doesn't move to
  // another day by itself when a game starts or ends.
  if (openingDay) {
    setPicked({ url, day: openingDay });
  }

  const playoffGroups = groupByRound(games, rounds);
  // Assumed until the games load, so the buttons don't jump.
  const hasPlayoff = games.length === 0 || playoffGroups.length > 0;
  const view = pickedView === "playoff" && !hasPlayoff ? "day" : pickedView;
  const groups = {
    day: () => groupGames(games.filter((g) => gameDayOf(g) === picked.day)),
    playoff: () => playoffGroups,
    all: () => groupGames(filterAll(games)),
  }[view]();

  return {
    view,
    setView,
    hasPlayoff,
    days,
    day: picked.day,
    setDay: (day) => setPicked({ url, day }),
    groups,
    url: picked.url,
  };
}
