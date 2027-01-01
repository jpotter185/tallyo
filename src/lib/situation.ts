import { Game } from "@/types/api-contract";

// College plays start with the time of the snap, like "(02:33) ".
const SNAP_TIME = /^\((\d{1,2}:\d{2})\)\s*(?=\S)/;

/**
 * Where a live game stands before the next play: the down and the ball's place
 * in football, like "1st & 10 at BYU 6", or the count and the outs in baseball.
 * Empty when there is nothing to say, for example at halftime and in hockey.
 */
export function currentSituation(game: Game): string {
  if (game.balls != null && game.strikes != null) {
    const outs =
      game.outs == null
        ? ""
        : `, ${game.outs} ${game.outs === 1 ? "out" : "outs"}`;
    return `${game.balls}-${game.strikes}${outs}`;
  }
  const { currentDownAndDistance, down, ballLocation } = game;
  if (currentDownAndDistance) {
    return currentDownAndDistance;
  }
  if (!ballLocation) {
    return down ?? "";
  }
  return down ? `${down} at ${ballLocation}` : `Ball at ${ballLocation}`;
}

/**
 * The last play, with the down it was run on and the time of the snap taken out
 * of its text, like "4th & 1 at BYU 6 · 2:33". Null when there is no last play.
 */
export function lastPlayOf(game: Game): { text: string; when: string } | null {
  if (!game.lastPlay) {
    return null;
  }
  const clock = SNAP_TIME.exec(game.lastPlay)?.[1].replace(/^0(?=\d:)/, "");
  return {
    text: game.lastPlay.replace(SNAP_TIME, ""),
    when: [game.lastPlaySituation, clock].filter(Boolean).join(" · "),
  };
}

export interface WinChance {
  left: number;
  right: number;
}

/**
 * Each team's chance to win, from 0 to 1, as ESPN gives it. The two can add up to
 * less than 1, since a game can end in a tie. Null without both.
 */
export function winChanceOf(
  game: Game,
  leftSide: "homeStats" | "awayStats",
): WinChance | null {
  if (!game.homeWinPercentage || !game.awayWinPercentage) {
    return null;
  }
  const home = Number(game.homeWinPercentage);
  const away = Number(game.awayWinPercentage);
  if (!Number.isFinite(home) || !Number.isFinite(away)) {
    return null;
  }
  return leftSide === "homeStats"
    ? { left: home, right: away }
    : { left: away, right: home };
}
