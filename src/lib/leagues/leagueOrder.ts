import { Game } from "@/types/api-contract";
import { LeagueId } from "@/lib/leagues/leagueConfig";

// A league counts as in season when it has a game within this many days of
// today, before or after.
export const IN_SEASON_WINDOW_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface LeagueOrderPrefs {
  // League ids in the order the person picked, or null if they haven't.
  order: LeagueId[] | null;
  // When true, in-season leagues stay where the person put them instead of
  // moving to the front.
  alwaysUseMyOrder: boolean;
}

export const DEFAULT_LEAGUE_ORDER_PREFS: LeagueOrderPrefs = {
  order: null,
  alwaysUseMyOrder: false,
};

export function parseLeagueOrderPrefs(raw: string | null): LeagueOrderPrefs {
  if (!raw) {
    return DEFAULT_LEAGUE_ORDER_PREFS;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) {
      return DEFAULT_LEAGUE_ORDER_PREFS;
    }
    const { order, alwaysUseMyOrder } = value as Record<string, unknown>;
    return {
      order:
        Array.isArray(order) && order.every((id) => typeof id === "string")
          ? order
          : null,
      alwaysUseMyOrder: alwaysUseMyOrder === true,
    };
  } catch {
    return DEFAULT_LEAGUE_ORDER_PREFS;
  }
}

export function parseLeagueIdList(raw: string | null): LeagueId[] | null {
  if (!raw) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) && value.every((id) => typeof id === "string")
      ? value
      : null;
  } catch {
    return null;
  }
}

// Sorts leagues by the saved order. Leagues the saved order doesn't mention
// (a league added since) go last, in their original order; saved ids for
// leagues that no longer exist are ignored.
export function applySavedOrder<T extends { id: LeagueId }>(
  leagues: T[],
  order: LeagueId[] | null,
): T[] {
  if (!order) {
    return leagues;
  }
  const rank = new Map(order.map((id, index) => [id, index]));
  return leagues
    .map((league, index) => ({
      league,
      rank: rank.get(league.id) ?? order.length + index,
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ league }) => league);
}

// In-season leagues first, each group in the person's saved order (or the
// backend's order if they haven't picked one). With no in-season data yet, or
// with "always use my order" on, it's just the saved order.
export function orderLeagues<T extends { id: LeagueId }>(
  leagues: T[],
  prefs: LeagueOrderPrefs,
  inSeasonIds: ReadonlySet<LeagueId> | null,
): T[] {
  const saved = applySavedOrder(leagues, prefs.order);
  if (prefs.alwaysUseMyOrder || !inSeasonIds) {
    return saved;
  }
  return [
    ...saved.filter((league) => inSeasonIds.has(league.id)),
    ...saved.filter((league) => !inSeasonIds.has(league.id)),
  ];
}

export function moveLeague(
  ids: LeagueId[],
  index: number,
  offset: -1 | 1,
): LeagueId[] {
  const target = index + offset;
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) {
    return ids;
  }
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

// For daily leagues: game days arrive as local YYYY-MM-DD strings.
export function hasGameDayNear(dates: string[], now: Date): boolean {
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  return dates.some((isoDate) => {
    const [year, month, day] = isoDate.split("-").map(Number);
    if (!year || !month || !day) {
      return false;
    }
    const dayTime = new Date(year, month - 1, day).getTime();
    // Rounding absorbs the hour a daylight saving change adds or removes.
    return (
      Math.round(Math.abs(dayTime - today) / DAY_MS) <= IN_SEASON_WINDOW_DAYS
    );
  });
}

// For weekly leagues: this week's games, with full start times.
export function hasGameNear(games: Game[], now: Date): boolean {
  return games.some((game) => {
    const start = new Date(game.isoDate || game.date).getTime();
    return (
      Number.isFinite(start) &&
      Math.abs(start - now.getTime()) <= IN_SEASON_WINDOW_DAYS * DAY_MS
    );
  });
}
