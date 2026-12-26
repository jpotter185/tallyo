import { Game } from "@/types/api-contract";
import { groupGames } from "@/lib/gameGroups";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import GameCard from "./GameCard/GameCard";

interface GameListProps {
  games: Game[];
  error?: Error;
  isLoading: boolean;
  openGames: Record<string, boolean>;
  toggleOpenGame: (id: string) => void;
  league: LeagueRuntimeConfig;
}

const GameList: React.FC<GameListProps> = ({
  games,
  error,
  isLoading,
  openGames,
  toggleOpenGame,
  league,
}) => {
  const groups = groupGames(games);
  // The day picker already says which day it is, so a league that goes by day
  // needs headings only to split live games from the rest.
  const showTitles = league.contextMode === "season" || groups.length > 1;

  return (
    <div>
      {isLoading && (
        <div className="text-sm text-gray-600 dark:text-gray-300 py-1">
          Updating games...
        </div>
      )}
      {error && (
        <div role="alert" className="py-1">
          {games.length > 0
            ? "Couldn't update these games, so the scores may be old."
            : "Couldn't load games."}
        </div>
      )}
      {!isLoading && !error && games.length === 0 && (
        <div>No games match filter</div>
      )}
      {groups.map((group) => (
        <section key={group.title}>
          {showTitles && (
            <h2 className="pt-3 pb-2 font-mono font-bold">{group.title}</h2>
          )}
          <div className="grid items-start gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {group.games.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                isOpen={!!openGames[game.id]}
                toggleOpenGame={() => toggleOpenGame(game.id)}
                league={league}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export default GameList;
