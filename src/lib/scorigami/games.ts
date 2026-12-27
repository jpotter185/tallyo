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

/**
 * Every final score there has been, like "20-17", with the id of the game that
 * had it first. The id is empty for games from before the seasons Tallyo shows.
 */
export type FirstGames = Record<string, string>;

/** Adds the finished games among these to the scores that came before them. */
export function addFinalScores(first: FirstGames, games: Game[]): FirstGames {
  const result = { ...first };
  const byStart = [...games].sort(
    (a, b) => Date.parse(a.isoDate) - Date.parse(b.isoDate),
  );
  for (const game of byStart) {
    const scores = scoresOf(game);
    if (isFinalGame(game.gameStatus) && countsForScorigami(game) && scores) {
      result[scoreKey(...scores)] ??= game.id;
    }
  }
  return result;
}

/**
 * The score of a game that ended on one no earlier game had, or null. A score
 * that isn't in the list yet belongs to a game that just ended.
 */
export function scorigamiOf(game: Game, first: FirstGames): string | null {
  const scores = scoresOf(game);
  if (!isFinalGame(game.gameStatus) || !countsForScorigami(game) || !scores) {
    return null;
  }
  const key = scoreKey(...scores);
  return (first[key] ?? game.id) === game.id ? key : null;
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
