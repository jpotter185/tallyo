import { CurrentContext, Game } from "@/types/api-contract";
import { LeagueId, getLeagueConfigById } from "@/lib/leagues/leagueConfig";
import { SAMPLE_BOWLS } from "./bowls";
import {
  SampleState,
  TODAY_STATES,
  gamesPerDay,
  sampleGame,
  toGame,
} from "./games";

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
  cbb: daysAround(14),
  mls: [-49, -42, -35, 56, 63],
};

const PRESEASON = 1;
const REGULAR_SEASON = 2;
const POSTSEASON = 3;

// The NFL is always in week 10, which leaves finished weeks before it and
// scheduled weeks after it. College football is always in bowl season, which
// has a page of its own.
const CURRENT_WEEKS: Record<LeagueId, { seasonType: number; week: number }> = {
  nfl: { seasonType: REGULAR_SEASON, week: 10 },
  cfb: { seasonType: POSTSEASON, week: 1 },
};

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

export function sampleContext(
  league: LeagueId,
  now: Date,
  timeZone: string,
): CurrentContext {
  const date = localIsoDate(now, timeZone);
  const [year, month] = date.split("-").map(Number);
  return {
    // A season is named for the year it starts, and runs into the next one.
    year: month >= 8 ? year : year - 1,
    ...(CURRENT_WEEKS[league] ?? CURRENT_WEEKS.nfl),
    date,
  };
}

const roundToHalfHour = (time: number) =>
  Math.round(time / (HOUR_MS / 2)) * (HOUR_MS / 2);

// Weeks counted from the season's first, preseason included.
function weekPosition(
  league: LeagueId,
  seasonType: number,
  week: number,
): number {
  const preseason = weeksIn(league, PRESEASON);
  return seasonType === POSTSEASON
    ? preseason + weeksIn(league, REGULAR_SEASON) + week
    : seasonType === REGULAR_SEASON
      ? preseason + week
      : week;
}

// A whole college postseason. This season's has games over, under way and to
// come today, and other seasons' are the same days in another year.
function bowlGames(
  league: LeagueId,
  year: number,
  weeksFromNow: number,
  today: number,
  now: Date,
): Game[] {
  const days = Array.from(new Set(SAMPLE_BOWLS.map(({ day }) => day)));
  return SAMPLE_BOWLS.map(({ name, day, todayGame, undecided }, index) => {
    const dayIndex = days.indexOf(day);
    const order = SAMPLE_BOWLS.slice(0, index).filter(
      (bowl) => bowl.day === day,
    ).length;
    const isCurrent = weeksFromNow === 0;
    const isPast = isCurrent ? day < 0 : weeksFromNow < 0;
    const state: SampleState =
      isCurrent && todayGame
        ? todayGame.state
        : isPast
          ? "final"
          : undecided
            ? "undecided"
            : "upcoming";
    const start =
      isCurrent && todayGame
        ? new Date(
            roundToHalfHour(now.getTime() + todayGame.hoursFromNow * HOUR_MS),
          )
        : new Date(
            `${isoDateOf(today + weeksFromNow * 7 + day)}T${17 + order}:00:00Z`,
          );
    const game = sampleGame({
      league,
      state,
      // Past every number that otherGames gives to a week.
      day: (year % 100) * 1000 + 100 + dayIndex,
      // Starts at another slot each day, because one team is always in the first.
      slot: (dayIndex + order) % gamesPerDay(league),
    });
    return toGame(game, start, name);
  });
}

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
  const current = sampleContext(league, now, timeZone);
  const position = weekPosition(league, seasonType, week);
  const weeksFromNow =
    position -
    weekPosition(league, current.seasonType, current.week) +
    (year - current.year) * 52;
  const today = dayNumber(current.date);
  const { seasonTypesByDay } = getLeagueConfigById(league) ?? {};
  if (seasonTypesByDay?.has(String(seasonType))) {
    return bowlGames(league, year, weeksFromNow, today, now);
  }
  if (weeksFromNow === 0) {
    return currentGames(league, now);
  }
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
  const context = sampleContext(league, now, timeZone);
  return isWeeklyLeague(league)
    ? sampleGamesInWeek(league, context, now, timeZone)
    : sampleGamesOnDate(league, context.date, now, timeZone);
}
