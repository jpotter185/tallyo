"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { ChevronUp } from "lucide-react";
import { fetcher } from "@/lib/api/fetcher";
import { gameDetailsUrl } from "@/lib/api/client";
import {
  isFinalGame,
  isScheduledGame,
  shouldPollGameStats,
} from "@/lib/gameStatus";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { Game, GameDetails, StatLeader } from "@/types/api-contract";
import FullsizeGameCard from "./FullSizeGameCard";
import FullSizeGameHeader from "./FullSizeGameHeader";
import CompactGameCard from "./CompactGameCard";

interface GameProps {
  game: Game;
  isOpen: boolean;
  toggleOpenGame: () => void;
  league: LeagueRuntimeConfig;
  // Puts the day on a closed card even before the game is over.
  showDay?: boolean;
}

const GameCard: React.FC<GameProps> = ({
  game,
  isOpen,
  toggleOpenGame,
  league,
  showDay = false,
}) => {
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isScoringPlaysOpen, setIsScoringPlaysOpen] = useState(false);
  const [isTeamStatsOpen, setIsTeamStatsOpen] = useState(false);
  const [isPlayersOpen, setIsPlayersOpen] = useState(false);

  // The compact card shows none of this. Football box scores make it about
  // 20 KB, and a college Saturday has 30 or more live cards polling at once.
  const { data: details, mutate: reloadDetails } = useSWR<GameDetails>(
    isOpen ? gameDetailsUrl(game.id) : null,
    fetcher,
    shouldPollGameStats(game.gameStatus)
      ? { refreshInterval: 10000 }
      : undefined,
  );

  // Details stop refreshing once the game is final, and the status can get here
  // before the last plays do, so load them once more when it changes.
  const isFinal = isFinalGame(game.gameStatus);
  const wasFinal = useRef(isFinal);
  useEffect(() => {
    if (isOpen && isFinal && !wasFinal.current) {
      void reloadDetails();
    }
    wasFinal.current = isFinal;
  }, [isOpen, isFinal, reloadDetails]);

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
      className={`border border-gray-300 dark:border-gray-500 rounded-lg shadow-lg bg-neutral-300 dark:bg-neutral-700 transition-transform duration-300 ${
        isOpen ? "" : "scale-[0.99]"
      }`}
    >
      {/* Only this opens and closes the game, so a tap on the stats below
          can't. One button for both states keeps keyboard focus on it. */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={toggleOpenGame}
        className={`block w-full rounded-lg text-left cursor-pointer touch-manipulation ${
          isOpen ? "px-3 pt-3 pb-2" : "px-3 py-2"
        }`}
      >
        {isOpen ? (
          <>
            <FullSizeGameHeader game={game} league={league} />
            <ChevronUp className="mx-auto h-5 w-5" aria-hidden="true" />
          </>
        ) : (
          <CompactGameCard
            game={game}
            teamOrder={league.teamOrder}
            showDay={showDay}
          />
        )}
      </button>
      {isOpen && (
        <div className="px-3 pb-3">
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
        </div>
      )}
    </div>
  );
};

export default GameCard;
