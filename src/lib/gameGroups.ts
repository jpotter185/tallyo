import { Game } from "@/types/api-contract";
import { dayFormatter } from "@/lib/format/dateFormatter";
import { isFinalGame, isLiveDashboardGame } from "./gameStatus";

export interface GameGroup {
  title: string;
  games: Game[];
}

const startOf = (game: Game): number => new Date(game.isoDate).getTime();

const startOfDay = (time: number): number =>
  new Date(time).setHours(0, 0, 0, 0);

// Splits games into days under their own headings, keeping the days in the
// order in which they first come up.
function groupByDay(games: Game[], now: number): GameGroup[] {
  const today = startOfDay(now);
  // Noon tomorrow, so a day that's 23 or 25 hours long can't throw it off.
  const tomorrow = startOfDay(today + 36 * 60 * 60 * 1000);
  const days = new Map<number, Game[]>();
  for (const game of games) {
    const day = startOfDay(startOf(game));
    days.set(day, [...(days.get(day) ?? []), game]);
  }
  return Array.from(days.entries()).map(([day, dayGames]) => ({
    title:
      day === today
        ? "Today"
        : day === tomorrow
          ? "Tomorrow"
          : dayFormatter.format(day),
    games: dayGames,
  }));
}

// Orders a week or a day of games for someone who wants to know what's on and
// what just happened: live games, the rest of today, the latest results, the
// days to come, and then older results, newest first. Days are the viewer's
// own. A list with nothing left to play stays in the order it was played.
export function groupGames(games: Game[], now = Date.now()): GameGroup[] {
  const byStart = [...games].sort((a, b) => startOf(a) - startOf(b));
  const today = startOfDay(now);
  const live = byStart.filter((game) => isLiveDashboardGame(game));
  const others = byStart.filter((game) => !isLiveDashboardGame(game));
  const isOver = (game: Game) =>
    isFinalGame(game.gameStatus) || startOfDay(startOf(game)) < today;

  if (live.length === 0 && others.every(isOver)) {
    return groupByDay(others, now);
  }

  const isToday = (game: Game) => startOfDay(startOf(game)) === today;
  const todays = others.filter(isToday);
  const upcoming = others.filter((game) => !isOver(game) && !isToday(game));
  const results = others
    .filter((game) => isOver(game) && !isToday(game))
    .reverse();
  const latestDay = results.length > 0 ? startOfDay(startOf(results[0])) : 0;
  const latest = results.filter(
    (game) => startOfDay(startOf(game)) === latestDay,
  );
  const earlier = results.slice(latest.length);

  return [
    { title: "Live now", games: live },
    // Games still to come first, then today's finished ones.
    {
      title: "Today",
      games: [
        ...todays.filter((game) => !isOver(game)),
        ...todays.filter(isOver),
      ],
    },
    { title: "Latest results", games: latest },
    ...groupByDay(upcoming, now),
    { title: "Earlier results", games: earlier },
  ].filter((group) => group.games.length > 0);
}
