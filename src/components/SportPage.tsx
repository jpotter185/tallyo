"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import GameList from "@/components/GameList";
import Standings from "@/components/Standings";
import DatePicker from "@/components/DatePicker";
import SegmentedControl from "@/components/SegmentedControl";
import BowlPicker from "@/components/BowlPicker";
import WeekPicker from "@/components/WeekPicker";
import { fetcher } from "@/lib/api/fetcher";
import GameFilterMenu from "@/components/GameFilterMenu";
import { useBowlSeason } from "@/components/hooks/useBowlSeason";
import { useGameFilter } from "@/components/hooks/useGameFilter";
import { getClosestIsoDate, isToday, parseLocalIsoDate } from "@/lib/gameDays";
import { groupGames } from "@/lib/gameGroups";
import { gamesRefreshInterval } from "@/lib/gameStatus";
import { SeasonWeek, isSameWeek } from "@/lib/seasonWeeks";
import {
  contextUrl,
  gamesUrl,
  leaguesUrl,
  standingsUrl,
} from "@/lib/api/client";
import {
  LeagueId,
  LeagueRuntimeConfig,
  getFallbackLeagueMetadata,
  getLeagueConfigById,
} from "@/lib/leagues/leagueConfig";
import {
  CurrentContext,
  Game,
  LeagueMetadata,
  StandingsGroup,
} from "@/types/api-contract";

interface LoadedGames {
  url: string;
  games: Game[];
}

// Keeps the address with the games, so games kept on screen from the week or
// day picked before can be told from the current ones.
async function fetchGames(url: string): Promise<LoadedGames> {
  return { url, games: (await fetcher(url)) ?? [] };
}

// The backend's copy of the standings is at most a minute old too.
const STANDINGS_REFRESH_MS = 60 * 1000;

function loadedGamesRefreshInterval(loaded?: LoadedGames): number {
  return gamesRefreshInterval(loaded?.games);
}

// The backend's week can be past the last one the pickers list.
function toListedWeek(
  context: CurrentContext,
  config: LeagueRuntimeConfig,
): SeasonWeek {
  const seasonType = context.seasonType.toString();
  const lastWeek = config.numberOfWeeks.get(seasonType) ?? 1;
  return {
    year: String(context.year),
    seasonType,
    week: String(Math.min(Math.max(context.week, 1), lastWeek)),
  };
}

interface SportPageProps {
  league: LeagueId;
  // Instead of on the filter that's remembered, or the league's first one.
  opensOnAllGames?: boolean;
}

export default function SportPage({
  league,
  opensOnAllGames = false,
}: SportPageProps) {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [dateOptions, setDateOptions] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [view, setView] = useState<"games" | "standings">("games");
  const [currentWeek, setCurrentWeek] = useState<SeasonWeek | null>(null);
  const [pickedWeek, setPickedWeek] = useState<SeasonWeek | null>(null);
  const [openGames, setOpenGames] = useState<Record<string, boolean>>({});
  const toggleGame = (id: string) => {
    setOpenGames((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const { data: leaguesMetadata } = useSWR<LeagueMetadata[]>(
    leaguesUrl(),
    fetcher,
  );
  const config = getLeagueConfigById(
    league,
    leaguesMetadata ?? getFallbackLeagueMetadata(),
  );
  const hasConfig = !!config;
  const contextMode = config?.contextMode;

  const currentContextUrl = !hasConfig
    ? null
    : contextUrl(
        league,
        contextMode === "date" ? "date" : "season",
        userTimeZone,
      );

  const { data: context, error: contextError } = useSWR(
    currentContextUrl,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshInterval: 0,
    },
  );

  // One-time initialisation from the fetched context (guarded by isInitialized),
  // so the extra render from setting state here is intentional.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!config || !context || isInitialized) {
      return;
    }

    if (contextMode === "date") {
      const parsedDates = Array.isArray(context) ? (context as string[]) : [];
      if (parsedDates.length > 0) {
        setDateOptions(parsedDates);
        setSelectedDate(getClosestIsoDate(parsedDates));
      }
    } else if (
      typeof context === "object" &&
      context !== null &&
      "week" in context &&
      "year" in context &&
      "seasonType" in context
    ) {
      const seasonWeek = toListedWeek(context as CurrentContext, config);
      setCurrentWeek(seasonWeek);
      setPickedWeek(seasonWeek);
    }

    setIsInitialized(true);
  }, [contextMode, config, context, isInitialized]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const currentGamesUrl = useMemo(() => {
    if (!config || !isInitialized) {
      return null;
    }
    if (contextMode === "date") {
      if (!selectedDate) {
        return null;
      }
      return gamesUrl({ league, date: selectedDate, timezone: userTimeZone });
    }
    return pickedWeek ? gamesUrl({ league, ...pickedWeek }) : null;
  }, [
    config,
    contextMode,
    isInitialized,
    league,
    pickedWeek,
    selectedDate,
    userTimeZone,
  ]);

  const {
    data: loadedGames,
    error: gamesError,
    isLoading: isGamesLoading,
  } = useSWR<LoadedGames, Error>(currentGamesUrl, fetchGames, {
    keepPreviousData: true,
    refreshInterval: loadedGamesRefreshInterval,
  });
  // When a newly picked week or day fails to load, show the error alone rather
  // than the games from the one before.
  const games =
    gamesError && loadedGames?.url !== currentGamesUrl
      ? []
      : (loadedGames?.games ?? []);
  const {
    data: standings,
    error: standingsError,
    isLoading: isStandingsLoading,
  } = useSWR<StandingsGroup[], Error>(
    config?.supportsStandings ? standingsUrl(league) : null,
    fetcher,
    { refreshInterval: STANDINGS_REFRESH_MS },
  );

  const dates = useMemo(
    () =>
      // ISO dates sort by day as plain text.
      new Map<string, string>(
        [...dateOptions].sort().map((isoDate) => [
          isoDate,
          parseLocalIsoDate(isoDate).toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        ]),
      ),
    [dateOptions],
  );
  const closestDate = dates.size > 0 ? getClosestIsoDate(dateOptions) : "";

  const filter = useGameFilter(
    league,
    config,
    games,
    standings,
    !!standingsError,
    opensOnAllGames,
  );
  const applyFilter = filter?.apply ?? ((all: Game[]) => all);
  const isBowlSeason =
    !!pickedWeek && !!config?.seasonTypesByDay.has(pickedWeek.seasonType);
  const bowls = useBowlSeason(
    currentGamesUrl ?? "",
    // Not the games of the week shown before, which stay up during loading.
    isBowlSeason && loadedGames?.url === currentGamesUrl ? games : [],
    config?.playoffRounds ?? [],
    !!pickedWeek && !!currentWeek && isSameWeek(pickedWeek, currentWeek),
    applyFilter,
  );
  // Going from the bowls to a week, all of the bowls would show until it loads.
  const isStillBowls = !!loadedGames && loadedGames.url === bowls.url;
  const groups = isBowlSeason
    ? bowls.groups
    : groupGames(applyFilter(isStillBowls ? [] : games));
  // A day of bowls, or the playoff, is short enough to show whole.
  const shownFilter = isBowlSeason && bowls.view !== "all" ? null : filter;
  // A day picker already says which day it is, so games picked by day need
  // headings only to split live games from the rest.
  const isPickedByDay =
    contextMode === "date" || (isBowlSeason && bowls.view === "day");

  return (
    <div className="bg-sky-50 dark:bg-neutral-800 border border-gray-500 divide-y divide-x divide-gray-500">
      <Header />
      {!config && <div className="p-4">Unknown league: {league}</div>}
      {config?.supportsStandings && (
        <SegmentedControl
          label={config.label}
          options={[
            { value: "games", label: "Games" },
            { value: "standings", label: "Standings" },
          ]}
          value={view}
          onChange={setView}
        />
      )}
      {config && view === "games" && (
        <div className="p-3">
          {isInitialized ? (
            <>
              {pickedWeek && isBowlSeason && (
                <BowlPicker
                  league={config}
                  season={pickedWeek}
                  currentSeason={currentWeek}
                  onSeasonChange={setPickedWeek}
                  bowls={bowls}
                />
              )}
              {pickedWeek && !isBowlSeason && (
                <WeekPicker
                  league={config}
                  value={pickedWeek}
                  current={currentWeek}
                  onChange={setPickedWeek}
                />
              )}
              {dates.size > 0 && (
                <DatePicker
                  dates={dates}
                  value={selectedDate}
                  closestDate={closestDate}
                  isClosestToday={isToday(closestDate)}
                  onChange={setSelectedDate}
                />
              )}
              {shownFilter && <GameFilterMenu filter={shownFilter} />}
              <GameList
                groups={groups}
                showTitles={!isPickedByDay || groups.length > 1}
                showDay={isBowlSeason && bowls.view === "playoff"}
                error={gamesError}
                isLoading={isGamesLoading || !!shownFilter?.isLoading}
                openGames={openGames}
                toggleOpenGame={toggleGame}
                league={config}
              />
            </>
          ) : contextError ? (
            <div role="alert">Couldn&apos;t load the schedule.</div>
          ) : (
            <div>Loading...</div>
          )}
        </div>
      )}
      {config?.supportsStandings && view === "standings" && (
        <Standings
          standings={standings ?? []}
          error={standingsError}
          isLoading={isStandingsLoading}
          league={config.label}
          layout={config.standingsLayout}
        />
      )}
      <Footer isOpen={isContactOpen} setIsOpen={setIsContactOpen} />
    </div>
  );
}
