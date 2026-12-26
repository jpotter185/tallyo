"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { gameDetailsUrl } from "@/lib/api/client";
import { isScheduledGame, shouldPollGameStats } from "@/lib/gameStatus";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { Game, GameDetails, StatLeader } from "@/types/api-contract";
import FullsizeGameCard from "./FullSizeGameCard";
import CompactGameCard from "./CompactGameCard";

interface GameProps {
  game: Game;
  isOpen: boolean;
  toggleOpenGame: () => void;
  league: LeagueRuntimeConfig;
}

const GameCard: React.FC<GameProps> = ({
  game,
  isOpen,
  toggleOpenGame,
  league,
}) => {
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isScoringPlaysOpen, setIsScoringPlaysOpen] = useState(false);
  const [isTeamStatsOpen, setIsTeamStatsOpen] = useState(false);
  const [isPlayersOpen, setIsPlayersOpen] = useState(false);

  // The compact card shows none of this. Football box scores make it about
  // 20 KB, and a college Saturday has 30 or more live cards polling at once.
  const { data: details } = useSWR<GameDetails>(
    isOpen ? gameDetailsUrl(game.id) : null,
    fetcher,
    shouldPollGameStats(game.gameStatus)
      ? { refreshInterval: 10000 }
      : undefined,
  );

  // Until a game starts, the leaders are each team's for the season. The
  // details can be older than the game's status, so pick by status and never
  // fall back from one to the other.
  const currentLeaders = isScheduledGame(game.gameStatus)
    ? details?.seasonLeaders
    : details?.leaders;
  const leaders = new Map<string, StatLeader>(
    (currentLeaders ?? []).map((leader) => [
      `${leader.name}-${leader.teamId}`,
      leader,
    ]),
  );

  return (
    <div
      className={`border border-gray-300 dark:border-gray-500 p-5 rounded-lg shadow-lg bg-neutral-300 dark:bg-neutral-500 transition-transform duration-300 ${
        isOpen ? "p-2" : "p-1 scale-[0.99]"
      } cursor-pointer`}
      onClick={toggleOpenGame}
    >
      {isOpen ? (
        <FullsizeGameCard
          game={game}
          leaders={leaders}
          scoringPlays={details?.scoringPlays ?? []}
          isScoringPlaysOpen={isScoringPlaysOpen}
          toggleScoringPlays={() => setIsScoringPlaysOpen((open) => !open)}
          isStatsOpen={isStatsOpen}
          toggleStats={() => setIsStatsOpen((open) => !open)}
          isTeamStatsOpen={isTeamStatsOpen}
          toggleTeamStats={() => setIsTeamStatsOpen((open) => !open)}
          playerGroups={details?.players ?? []}
          isPlayersOpen={isPlayersOpen}
          togglePlayers={() => setIsPlayersOpen((open) => !open)}
          league={league}
        />
      ) : (
        <CompactGameCard game={game} teamOrder={league.teamOrder} />
      )}
    </div>
  );
};

export default GameCard;
