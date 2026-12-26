import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";

export interface SeasonWeek {
  year: string;
  seasonType: string;
  week: string;
}

export const weekNumbers = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => String(index + 1));

export const isSameWeek = (a: SeasonWeek, b: SeasonWeek): boolean =>
  a.year === b.year && a.seasonType === b.seasonType && a.week === b.week;

// The weeks on either side. They run on from one part of the season to the
// next, so week 18 is followed by the first week of the postseason.
export function getAdjacentWeeks(
  league: LeagueRuntimeConfig,
  value: SeasonWeek,
): { previous?: SeasonWeek; next?: SeasonWeek } {
  const allWeeks: SeasonWeek[] = Array.from(league.seasonTypes.keys()).flatMap(
    (seasonType) =>
      weekNumbers(league.numberOfWeeks.get(seasonType) ?? 0).map((week) => ({
        year: value.year,
        seasonType,
        week,
      })),
  );
  const position = allWeeks.findIndex((week) => isSameWeek(week, value));
  return {
    previous: position > 0 ? allWeeks[position - 1] : undefined,
    next: position >= 0 ? allWeeks[position + 1] : undefined,
  };
}
