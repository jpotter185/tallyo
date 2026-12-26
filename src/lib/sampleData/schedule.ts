import { CurrentContext, Game } from "@/types/api-contract";
import { LeagueId, getLeagueConfigById } from "@/lib/leagues/leagueConfig";
import { TODAY_STATES, gamesPerDay, sampleGame, toGame } from "./games";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DEFAULT_TIME_ZONE = "America/New_York";

// Which days the daily leagues play, counted from today. The regular ones play
// every day. MLS is between seasons, so previews also show a league with
// nothing on this week.
const daysAround = (days: number) =>
  Array.from({ length: days * 2 + 1 }, (_, index) => index - days);
const GAME_DAYS: Record<LeagueId, number[]> = {
  nhl: daysAround(14),
  mlb: daysAround(14),
  mls: [-49, -42, -35, 56, 63],
};

// Weekly leagues are always in this week of the regular season, which leaves
// finished weeks before it and scheduled weeks after it.
const CURRENT_WEEK = 10;
const PRESEASON = 1;
const REGULAR_SEASON = 2;
const POSTSEASON = 3;

export function isWeeklyLeague(league: LeagueId): boolean {
  return getLeagueConfigById(league)?.contextMode === "season";
}

function weeksIn(league: LeagueId, seasonType: number): number {
  const weeks = getLeagueConfigById(league)?.numberOfWeeks;
  return weeks?.get(String(seasonType)) ?? 0;
}

export function isSampleLeague(league: LeagueId): boolean {
  return isWeeklyLeague(league) || Object.hasOwn(GAME_DAYS, league);
}

function localIsoDate(now: Date, timeZone: string): string {
  // The en-CA locale writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone || DEFAULT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const dayNumber = (isoDate: string) => Date.parse(isoDate) / DAY_MS;

const isoDateOf = (day: number) =>
  new Date(day * DAY_MS).toISOString().slice(0, 10);

export function sampleGameDates(
  league: LeagueId,
  now: Date,
  timeZone: string,
): string[] {
  const today = dayNumber(localIsoDate(now, timeZone));
  return (GAME_DAYS[league] ?? []).map((offset) => isoDateOf(today + offset));
}

export function sampleContext(now: Date, timeZone: string): CurrentContext {
  const date = localIsoDate(now, timeZone);
  const [year, month] = date.split("-").map(Number);
  return {
    // A season is named for the year it starts, and runs into the next one.
    year: month >= 8 ? year : year - 1,
    seasonType: REGULAR_SEASON,
    week: CURRENT_WEEK,
    date,
  };
}

const roundToHalfHour = (time: number) =>
  Math.round(time / (HOUR_MS / 2)) * (HOUR_MS / 2);

// Today's games (this week's, for weekly leagues): some over, some under way
// and some still to come, whatever time it is now.
function currentGames(league: LeagueId, now: Date): Game[] {
  return TODAY_STATES.slice(0, gamesPerDay(league)).map((state, slot) => {
    const hoursFromNow = {
      final: isWeeklyLeague(league) ? -48 + slot * 3 : -5 - slot,
      live: -2,
      upcoming: slot - TODAY_STATES.indexOf("upcoming") + 1,
      postponed: -1,
    }[state];
    const start = new Date(
      roundToHalfHour(now.getTime() + hoursFromNow * HOUR_MS),
    );
    const game = sampleGame({ league, state, day: 0, slot });
    return toGame(game, start, slot === 0 ? "Rivalry Game" : undefined);
  });
}

// Games on another day or week, all finished or all still to come.
function otherGames(
  league: LeagueId,
  day: number,
  isoDate: string,
  isPast: boolean,
  headline?: string,
): Game[] {
  return Array.from({ length: gamesPerDay(league) }, (_, slot) => {
    const game = sampleGame({
      league,
      state: isPast ? "final" : "upcoming",
      day,
      slot,
    });
    const hour = 17 + (slot % 6);
    return toGame(game, new Date(`${isoDate}T${hour}:00:00Z`), headline);
  });
}

export function sampleGamesOnDate(
  league: LeagueId,
  isoDate: string,
  now: Date,
  timeZone: string,
): Game[] {
  const today = dayNumber(localIsoDate(now, timeZone));
  const day = dayNumber(isoDate);
  if (!(GAME_DAYS[league] ?? []).includes(day - today)) {
    return [];
  }
  return day === today
    ? currentGames(league, now)
    : otherGames(league, day, isoDate, day < today);
}

export function sampleGamesInWeek(
  league: LeagueId,
  { year, seasonType, week }: Omit<CurrentContext, "date">,
  now: Date,
  timeZone: string,
): Game[] {
  const current = sampleContext(now, timeZone);
  // Weeks counted from the season's first, preseason included.
  const preseason = weeksIn(league, PRESEASON);
  const position =
    seasonType === POSTSEASON
      ? preseason + weeksIn(league, REGULAR_SEASON) + week
      : seasonType === REGULAR_SEASON
        ? preseason + week
        : week;
  const weeksFromNow =
    position - (preseason + CURRENT_WEEK) + (year - current.year) * 52;
  if (weeksFromNow === 0) {
    return currentGames(league, now);
  }
  const today = dayNumber(current.date);
  return otherGames(
    league,
    (year % 100) * 1000 + position,
    isoDateOf(today + weeksFromNow * 7),
    weeksFromNow < 0,
    seasonType === POSTSEASON ? "Postseason" : undefined,
  );
}

export function sampleCurrentGames(
  league: LeagueId,
  now: Date,
  timeZone: string,
): Game[] {
  const context = sampleContext(now, timeZone);
  return isWeeklyLeague(league)
    ? sampleGamesInWeek(league, context, now, timeZone)
    : sampleGamesOnDate(league, context.date, now, timeZone);
}
