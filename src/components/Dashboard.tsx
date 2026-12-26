import { useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { currentGamesUrl, leaguesUrl } from "@/lib/api/client";
import {
  LeagueRuntimeConfig,
  buildLeagueConfigs,
  getFallbackLeagueMetadata,
} from "@/lib/leagues/leagueConfig";
import { isLiveDashboardGame } from "@/lib/gameStatus";
import { Game, LeagueMetadata } from "@/types/api-contract";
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
        <div className="grid items-start gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              isOpen={!!openGames[game.id]}
              toggleOpenGame={() => toggleGame(game.id)}
              league={league}
            />
          ))}
        </div>
      )}
    </div>
  );
};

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
  const liveLeagues = leagues.filter((league) => league.showInDashboard);
  const orderedLiveLeagues = useLeagueOrder(leagues).ordered.filter(
    (league) => league.showInDashboard,
  );
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const {
    data: liveGamesByLeague,
    error,
    isLoading,
  } = useSWR(
    ["live-games", userTimeZone, ...liveLeagues.map((league) => league.id)],
    async () => {
      const entries = await Promise.all(
        liveLeagues.map(async (league) => {
          const data: Game[] = await fetcher(
            currentGamesUrl(league.id, userTimeZone),
          );
          const games = (data ?? [])
            .filter((game) => isLiveDashboardGame(game))
            .sort(
              (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
            );
          return [league.id, games] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<string, Game[]>;
    },
    { refreshInterval: 10000 },
  );

  const hasAnyLiveGames = liveLeagues.some(
    (league) => (liveGamesByLeague?.[league.id]?.length ?? 0) > 0,
  );

  return (
    <div className="p-4">
      {isLoading ? <div>Loading live games...</div> : null}
      {error ? (
        <div role="alert">
          {hasAnyLiveGames
            ? "Couldn't update these games, so the scores may be old."
            : "Couldn't load live games."}
        </div>
      ) : null}
      {!isLoading && !error && !hasAnyLiveGames ? (
        <div>No live games right now...</div>
      ) : null}
      {orderedLiveLeagues.map((league) => (
        <LiveLeagueSection
          key={league.id}
          league={league}
          games={liveGamesByLeague?.[league.id] ?? []}
        />
      ))}
    </div>
  );
};

export default Dashboard;
