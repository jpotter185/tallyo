import { Game } from "@/types/api-contract";

const IN_PROGRESS_STATUSES = new Set([
  "STATUS_IN_PROGRESS",
  "STATUS_HALFTIME",
  "STATUS_END_PERIOD",
]);

const SCHEDULED_STATUS = "STATUS_SCHEDULED";
// Soccer finals arrive as STATUS_FULL_TIME rather than STATUS_FINAL.
const FINAL_STATUSES = new Set(["STATUS_FINAL", "STATUS_FULL_TIME"]);
const POSTPONED_STATUS = "STATUS_POSTPONED";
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

export function shouldPollGameStats(status?: string): boolean {
  return !isScheduledGame(status) && !isFinalGame(status);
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
const MAX_REFRESH_WAIT_MS = 60 * 60 * 1000;

// How long to wait before fetching a list of games again: 10 seconds while one
// is live, until the next kickoff (an hour at most) when one is still to come,
// and 0, which SWR reads as never, once there's nothing left to wait for.
// Games that haven't loaded yet count as live: SWR stops asking after a 0.
export function gamesRefreshInterval(games?: Game[]): number {
  if (!games || games.some(isLiveDashboardGame)) {
    return LIVE_REFRESH_MS;
  }
  const now = Date.now();
  const waits = games
    .filter((game) => isScheduledGame(game.gameStatus))
    .map((game) => new Date(game.isoDate).getTime() - now)
    .filter((wait) => wait > 0);
  return waits.length > 0 ? Math.min(...waits, MAX_REFRESH_WAIT_MS) : 0;
}

export function isLiveDashboardGame(game: Game): boolean {
  if (
    isFinalGame(game.gameStatus) ||
    game.gameStatus === POSTPONED_STATUS ||
    !!game.winner ||
    game.final === true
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
