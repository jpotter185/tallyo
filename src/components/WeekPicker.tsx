import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import Selector from "./Selector";
import Stepper from "./Stepper";

export interface SeasonWeek {
  year: string;
  seasonType: string;
  week: string;
}

interface WeekPickerProps {
  league: LeagueRuntimeConfig;
  value: SeasonWeek;
  // The week being played now, for the button that goes back to it.
  current: SeasonWeek | null;
  onChange: (value: SeasonWeek) => void;
}

const weekNumbers = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => String(index + 1));

const isSameWeek = (a: SeasonWeek, b: SeasonWeek): boolean =>
  a.year === b.year && a.seasonType === b.seasonType && a.week === b.week;

// Picks a week of a season. The arrows run on from one part of the season to
// the next, so week 18 is followed by the first week of the postseason.
const WeekPicker: React.FC<WeekPickerProps> = ({
  league,
  value,
  current,
  onChange,
}) => {
  const seasonTypes = Array.from(league.seasonTypes.keys());
  const allWeeks: SeasonWeek[] = seasonTypes.flatMap((seasonType) =>
    weekNumbers(league.numberOfWeeks.get(seasonType) ?? 0).map((week) => ({
      year: value.year,
      seasonType,
      week,
    })),
  );
  const position = allWeeks.findIndex((week) => isSameWeek(week, value));
  const previous = position > 0 ? allWeeks[position - 1] : undefined;
  const next = position >= 0 ? allWeeks[position + 1] : undefined;

  const weeks = weekNumbers(league.numberOfWeeks.get(value.seasonType) ?? 1);
  // "2026 Post", short enough to sit beside the week on a phone.
  const seasons = new Map<string, string>(
    league.yearOptions.flatMap((year) =>
      seasonTypes.map((seasonType): [string, string] => [
        `${year}:${seasonType}`,
        `${year} ${league.seasonTypes.get(seasonType)?.replace(/ ?season$/i, "")}`,
      ]),
    ),
  );

  return (
    <div className="flex flex-wrap gap-2 pb-2">
      <Stepper
        unit="week"
        options={weeks}
        displayMap={new Map(weeks.map((week) => [week, `Week ${week}`]))}
        value={value.week}
        minWidth="min-w-49"
        onChange={(week) => onChange({ ...value, week })}
        onPrevious={previous && (() => onChange(previous))}
        onNext={next && (() => onChange(next))}
      />
      <div>
        <Selector
          label="Season"
          data={Array.from(seasons.keys())}
          displayMap={seasons}
          currentValue={`${value.year}:${value.seasonType}`}
          setCurrentValue={(season) => {
            const [year, seasonType] = season.split(":");
            const lastWeek = league.numberOfWeeks.get(seasonType) ?? 1;
            const week = Number(value.week) > lastWeek ? "1" : value.week;
            onChange({ year, seasonType, week });
          }}
        />
      </div>
      {current && !isSameWeek(current, value) && (
        <button
          type="button"
          onClick={() => onChange(current)}
          className="min-h-11 px-3 rounded-lg border border-gray-500 cursor-pointer touch-manipulation hover:bg-sky-100 dark:hover:bg-neutral-700"
        >
          This week
        </button>
      )}
    </div>
  );
};

export default WeekPicker;
