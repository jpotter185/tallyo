import { Game } from "@/types/api-contract";
import { isFinalGame, isInProgressGame } from "@/lib/gameStatus";
import { LiveScore, parseGameClock, scoreKey } from "./chance";

const PLAYOFF_HEADLINE = /Playoffs|[AN]FC Championship|Super Bowl/;
const AUGUST = 7;

// The Pro Bowl and preseason games aren't NFL results. The Pro Bowl's teams are
// the conferences, and the regular season hasn't started in August since 1997.
function countsForScorigami(game: Game): boolean {
  const isProBowl = [game.awayTeam, game.homeTeam].some(({ abbreviation }) =>
    ["AFC", "NFC"].includes(abbreviation),
  );
  return !isProBowl && new Date(game.isoDate).getUTCMonth() !== AUGUST;
}

// Null without a number for both teams, so a missing score can't pass for 0.
function scoresOf(game: Game): [away: number, home: number] | null {
  const scores = [game.awayScore, game.homeScore].map((score) =>
    score ? Number(score) : NaN,
  );
  return scores.some(Number.isNaN) ? null : [scores[0], scores[1]];
}

/** The final scores of the games that are over, like "20-17". */
export function finalScoresOf(games: Game[]): string[] {
  return games
    .filter((game) => isFinalGame(game.gameStatus) && countsForScorigami(game))
    .map(scoresOf)
    .filter((scores) => scores !== null)
    .map(([away, home]) => scoreKey(away, home));
}

/** Where a live game stands, or null when it has no scorigami chance. */
export function liveScoreOf(game: Game): LiveScore | null {
  const clock = parseGameClock(game.shortPeriod);
  const scores = scoresOf(game);
  if (
    !isInProgressGame(game.gameStatus) ||
    !countsForScorigami(game) ||
    !clock ||
    !scores
  ) {
    return null;
  }
  return {
    ...clock,
    away: scores[0],
    home: scores[1],
    isPlayoff: PLAYOFF_HEADLINE.test(game.headline ?? ""),
  };
}

/**
 * Whether a touchdown is in but its try isn't. ESPN adds the 6 points first and
 * the rest about half a minute later, so for that long the score can look like a
 * new one that the extra point undoes. Seen from the last play alone, so a
 * timeout before the try hides it.
 */
export function isTryPending(game: Game): boolean {
  // A reversed call comes first in the text, with the one that stands after it.
  const play = game.lastPlay?.split("REVERSED").at(-1) ?? "";
  return (
    /TOUCHDOWN(?! NULLIFIED)/.test(play) &&
    !/extra point|conversion/i.test(play)
  );
}
