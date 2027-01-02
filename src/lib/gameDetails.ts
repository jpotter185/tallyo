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
