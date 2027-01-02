import { isScheduledGame } from "@/lib/gameStatus";
import { Game, GameDetails } from "@/types/api-contract";

/**
 * The game with the stats and chances to win from its details. College
 * basketball has them there, because the backend only reads them when someone
 * opens a game. The other leagues have them on the game already.
 */
export const withDetails = (game: Game, details?: GameDetails): Game => ({
  ...game,
  stats: details?.stats ?? game.stats,
  homeWinPercentage: details?.homeWinPercentage ?? game.homeWinPercentage,
  awayWinPercentage: details?.awayWinPercentage ?? game.awayWinPercentage,
});

// What to say about the stats of a game that has them in its details, if
// anything. Before a game they're only the season leaders, which can just appear.
export const detailsNoticeFor = (
  game: Game,
  details: GameDetails | undefined,
  hasError: boolean,
): string | null => {
  if (details) {
    return hasError
      ? "The stats couldn't be refreshed, so these may be old."
      : null;
  }
  if (hasError) {
    return "The stats couldn't be loaded.";
  }
  return isScheduledGame(game.gameStatus) ? null : "Loading stats...";
};
