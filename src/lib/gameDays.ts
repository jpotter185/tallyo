import { Game } from "@/types/api-contract";
import { isLiveDashboardGame } from "./gameStatus";

// Days are the viewer's own, written as YYYY-MM-DD.

export function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return [year, month, day].join("-");
}

export function parseLocalIsoDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function isToday(isoDate: string, now = Date.now()): boolean {
  return isoDate === toLocalIsoDate(new Date(now));
}

export function getClosestIsoDate(dates: string[], now = Date.now()): string {
  const todayIso = toLocalIsoDate(new Date(now));
  if (dates.includes(todayIso)) {
    return todayIso;
  }
  return dates
    .map((date) => ({
      date,
      diff: Math.abs(parseLocalIsoDate(date).getTime() - now),
    }))
    .sort((a, b) => a.diff - b.diff)[0].date;
}

export function gameDayOf(game: Game): string {
  return toLocalIsoDate(new Date(game.isoDate));
}

// The days that have a game, oldest first.
export function listGameDays(games: Game[]): string[] {
  return Array.from(new Set(games.map(gameDayOf))).sort();
}

const LATE_GAME_MS = 24 * 60 * 60 * 1000;

// The day to open the season being played on: the one with a game under way,
// which is yesterday's when a late game runs past midnight, or else the closest
// to today. A game that's stuck without a result for longer than a day doesn't
// count as under way. Undefined when there are no games.
export function getOpeningDay(
  games: Game[],
  now = Date.now(),
): string | undefined {
  const liveDays = listGameDays(
    games.filter(
      (game) =>
        isLiveDashboardGame(game) &&
        now - new Date(game.isoDate).getTime() < LATE_GAME_MS,
    ),
  );
  if (liveDays.length > 0) {
    return liveDays[0];
  }
  return games.length > 0
    ? getClosestIsoDate(listGameDays(games), now)
    : undefined;
}
