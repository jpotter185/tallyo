import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { currentGamesUrl, leaguesUrl, standingsUrl } from "@/lib/api/client";
import { FEATURED, filterGames, listConferences } from "@/lib/gameFilter";
import {
  LeagueRuntimeConfig,
  buildLeagueConfigs,
  getFallbackLeagueMetadata,
} from "@/lib/leagues/leagueConfig";
import { isLiveDashboardGame } from "@/lib/gameStatus";
import { Game, LeagueMetadata, StandingsGroup } from "@/types/api-contract";
import GameCard from "./GameCard/GameCard";
import CollapsableSection from "./CollapsableSection";
import { useLeagueOrder } from "./hooks/useLeagueOrder";

interface LiveLeagueSectionProps {
  league: LeagueRuntimeConfig;
  games: Game[];
}

const LiveLeagueSection: React.FC<LiveLeagueSectionProps> = ({
  league,
  games,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [openGames, setOpenGames] = useState<Record<string, boolean>>({});

  const toggleGame = (id: string) => {
    setOpenGames((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // College basketball can have 60 games on at once, which would bury the other
  // leagues. Only the games its own page opens on show here. Until the standings
  // load, or without them, that's the Top 25's.
  const featured = league.featuredConferences;
  const { data: standings, error: standingsError } = useSWR<StandingsGroup[]>(
    featured && games.length > 0 ? standingsUrl(league.id) : null,
    fetcher,
  );
  const shownGames = featured
    ? filterGames(
        games,
        FEATURED,
        listConferences(
          standings ?? [],
          league.conferenceLabels ?? new Map(),
          featured,
        ),
      )
    : games;
  // Not while it would still go down.
  const hiddenCount =
    standings || standingsError ? games.length - shownGames.length : 0;

  if (games.length === 0) {
    return null;
  }

  return (
    <div>
      <CollapsableSection
        title={`Live ${league.label} Games`}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      />
      {isOpen && (
        <>
          <div className="grid items-start gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {shownGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                isOpen={!!openGames[game.id]}
                toggleOpenGame={() => toggleGame(game.id)}
                league={league}
              />
            ))}
          </div>
          {hiddenCount > 0 && (
            <Link
              href={`${league.path}?games=all`}
              className="inline-flex min-h-11 items-center font-medium text-blue-800 hover:underline dark:text-blue-300"
            >
              {hiddenCount} {shownGames.length > 0 ? "more " : ""}live{" "}
              {league.label} {hiddenCount === 1 ? "game" : "games"}
            </Link>
          )}
        </>
      )}
    </div>
  );
};

// The live games of these leagues, by league. One request key for all of them, so
// their sections show up together.
function useLiveGames(leagues: LeagueRuntimeConfig[], userTimeZone: string) {
  return useSWR(
    leagues.length > 0
      ? ["live-games", userTimeZone, ...leagues.map((league) => league.id)]
      : null,
    async () => {
      const entries = await Promise.all(
        leagues.map(async (league) => {
          const data: Game[] = await fetcher(
            currentGamesUrl(league.id, userTimeZone),
          );
          const games = (data ?? [])
            .filter((game) => isLiveDashboardGame(game))
            .sort(
              (a, b) =>
                new Date(a.isoDate).getTime() - new Date(b.isoDate).getTime(),
            );
          return [league.id, games] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<string, Game[]>;
    },
    { refreshInterval: 10000 },
  );
}

const Dashboard: React.FC = () => {
  const { data: leaguesMetadata } = useSWR<LeagueMetadata[]>(
    leaguesUrl(),
    fetcher,
  );
  const leagues = buildLeagueConfigs(
    leaguesMetadata ?? getFallbackLeagueMetadata(),
  );
  // Fetch in config order so the request key doesn't change when the order
  // does; show the sections in the person's order.
  const orderedLeagues = useLeagueOrder(leagues).ordered;
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error, isLoading } = useLiveGames(
    leagues.filter((league) => !league.featuredConferences),
    userTimeZone,
  );
  // College basketball has by far the most games. It loads by itself, so that
  // football never waits for it or stops updating because of it.
  const big = useLiveGames(
    leagues.filter((league) => league.featuredConferences),
    userTimeZone,
  );
  const liveGamesByLeague = { ...data, ...big.data };

  const hasLiveGames = (games: Record<string, Game[]> | undefined) =>
    Object.values(games ?? {}).some((list) => list.length > 0);
  const hasAnyLiveGames = hasLiveGames(liveGamesByLeague);
  const isSettled = !isLoading && !error && !big.isLoading && !big.error;

  return (
    <div className="p-4">
      {isLoading || (big.isLoading && !hasAnyLiveGames) ? (
        <div>Loading live games...</div>
      ) : null}
      {error ? (
        <div role="alert">
          {hasLiveGames(data)
            ? "Couldn't update these games, so the scores may be old."
            : "Couldn't load live games."}
        </div>
      ) : null}
      {big.error && !error ? (
        <div role="alert">
          {hasLiveGames(big.data)
            ? "Couldn't update the college basketball games, so their scores may be old."
            : "Couldn't load live college basketball games."}
        </div>
      ) : null}
      {isSettled && !hasAnyLiveGames ? (
        <div>No live games right now...</div>
      ) : null}
      {orderedLeagues.map((league) => (
        <LiveLeagueSection
          key={league.id}
          league={league}
          games={liveGamesByLeague[league.id] ?? []}
        />
      ))}
    </div>
  );
};

export default Dashboard;
