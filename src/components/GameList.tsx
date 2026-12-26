import { GameGroup } from "@/lib/gameGroups";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import GameCard from "./GameCard/GameCard";

interface GameListProps {
  groups: GameGroup[];
  showTitles: boolean;
  // Puts the day on games to come too, for groups whose title doesn't say it.
  showDay?: boolean;
  error?: Error;
  isLoading: boolean;
  openGames: Record<string, boolean>;
  toggleOpenGame: (id: string) => void;
  league: LeagueRuntimeConfig;
}

const GameList: React.FC<GameListProps> = ({
  groups,
  showTitles,
  showDay = false,
  error,
  isLoading,
  openGames,
  toggleOpenGame,
  league,
}) => {
  return (
    <div>
      {isLoading && (
        <div className="text-sm text-gray-600 dark:text-gray-300 py-1">
          Updating games...
        </div>
      )}
      {error && (
        <div role="alert" className="py-1">
          {groups.length > 0
            ? "Couldn't update these games, so the scores may be old."
            : "Couldn't load games."}
        </div>
      )}
      {!isLoading && !error && groups.length === 0 && (
        <div>No games match filter</div>
      )}
      {/* One flat grid, so a card that changes group when its game starts or
          ends only moves, and keeps its open sections. */}
      <div className="grid items-start gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {groups.flatMap((group) => [
          showTitles && (
            <h2
              key={group.title}
              className="col-span-full pt-2 font-mono font-bold"
            >
              {group.title}
            </h2>
          ),
          ...group.games.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              isOpen={!!openGames[game.id]}
              toggleOpenGame={() => toggleOpenGame(game.id)}
              league={league}
              showDay={showDay}
            />
          )),
        ])}
      </div>
    </div>
  );
};

export default GameList;
