"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import GameList from "@/components/GameList";
import Standings from "@/components/Standings";
import DatePicker from "@/components/DatePicker";
import SegmentedControl from "@/components/SegmentedControl";
import WeekPicker, { SeasonWeek } from "@/components/WeekPicker";
import { fetcher } from "@/lib/api/fetcher";
import { gamesRefreshInterval } from "@/lib/gameStatus";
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
  const isListed = context.week >= 1 && context.week <= lastWeek;
  return {
    year: String(context.year),
    seasonType,
    week: isListed ? String(context.week) : "1",
  };
}

interface SportPageProps {
  league: LeagueId;
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return [year, month, day].join("-");
}

function parseLocalIsoDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isToday(isoDate: string): boolean {
  return isoDate === toLocalIsoDate(new Date());
}

function getClosestIsoDate(dates: string[]): string {
  const todayIso = toLocalIsoDate(new Date());
  if (dates.includes(todayIso)) {
    return todayIso;
  }
  const now = Date.now();
  return dates
    .map((date) => ({
      date,
      diff: Math.abs(parseLocalIsoDate(date).getTime() - now),
    }))
    .sort((a, b) => a.diff - b.diff)[0].date;
}

export default function SportPage({ league }: SportPageProps) {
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
              {pickedWeek && (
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
              <GameList
                games={games}
                error={gamesError}
                isLoading={isGamesLoading}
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
