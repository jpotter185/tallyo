import { Game } from "@/types/api-contract";

const IN_PROGRESS_STATUSES = new Set([
  "STATUS_IN_PROGRESS",
  "STATUS_HALFTIME",
  "STATUS_END_PERIOD",
]);

const SCHEDULED_STATUS = "STATUS_SCHEDULED";
// Soccer finals arrive as STATUS_FULL_TIME rather than STATUS_FINAL.
const FINAL_STATUSES = new Set(["STATUS_FINAL", "STATUS_FULL_TIME"]);
const CALLED_OFF_STATUSES = new Set(["STATUS_POSTPONED", "STATUS_CANCELED"]);
const MAX_RECENTLY_STARTED_GAME_AGE_MS = 6 * 60 * 60 * 1000;

export function isScheduledGame(status?: string): boolean {
  return status === SCHEDULED_STATUS;
}

export function isFinalGame(status?: string): boolean {
  return !!status && FINAL_STATUSES.has(status);
}

export function isInProgressGame(status?: string): boolean {
  return !!status && IN_PROGRESS_STATUSES.has(status);
}

export function shouldShowGameScore(status?: string): boolean {
  return !isScheduledGame(status);
}

export function isCalledOffGame(status?: string): boolean {
  return !!status && CALLED_OFF_STATUSES.has(status);
}

export function shouldPollGameStats(status?: string): boolean {
  return (
    !isScheduledGame(status) && !isFinalGame(status) && !isCalledOffGame(status)
  );
}

export function shouldShowScheduledOrFinalDate(status?: string): boolean {
  return isScheduledGame(status) || isFinalGame(status);
}

export function shouldShowLiveGameDetails(status?: string): boolean {
  return !isScheduledGame(status) && !isFinalGame(status);
}

export function shouldShowGameChannel(status?: string): boolean {
  return !isFinalGame(status);
}

function isRecentlyStartedGame(isoDate?: string): boolean {
  if (!isoDate) {
    return false;
  }
  const startTime = new Date(isoDate).getTime();
  if (Number.isNaN(startTime)) {
    return false;
  }
  const now = Date.now();
  return (
    now >= startTime && now - startTime <= MAX_RECENTLY_STARTED_GAME_AGE_MS
  );
}

const LIVE_REFRESH_MS = 10 * 1000;
const UPCOMING_REFRESH_MS = 60 * 1000;
const DISTANT_REFRESH_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// How long to wait before fetching a list of games again: 10 seconds while one
// is live, a minute at most on the day of a game, an hour when the next one is
// further off, and 0, which SWR reads as never, once every game is over.
// Games that haven't loaded count as live, because SWR stops asking after a 0.
// The waits before a game stay short because a phone that sleeps through the
// start pauses the timer too.
export function gamesRefreshInterval(games?: Game[]): number {
  if (!games || games.some(isLiveDashboardGame)) {
    return LIVE_REFRESH_MS;
  }
  const scheduled = games.filter((game) => isScheduledGame(game.gameStatus));
  if (scheduled.length === 0) {
    return 0;
  }
  const now = Date.now();
  const waits = scheduled
    .map((game) => new Date(game.isoDate).getTime() - now)
    .filter((wait) => wait > 0);
  const nextWait = Math.min(...waits);
  return nextWait < DAY_MS
    ? Math.min(nextWait, UPCOMING_REFRESH_MS)
    : DISTANT_REFRESH_MS;
}

export function isLiveDashboardGame(game: Game): boolean {
  if (
    isFinalGame(game.gameStatus) ||
    isCalledOffGame(game.gameStatus) ||
    !!game.winner ||
    game.finalGame === true
  ) {
    return false;
  }

  if (isInProgressGame(game.gameStatus)) {
    return true;
  }

  if (isScheduledGame(game.gameStatus)) {
    return isRecentlyStartedGame(game.isoDate);
  }

  return true;
}
