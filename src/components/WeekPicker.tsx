import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { SeasonWeek, getAdjacentWeeks, weekNumbers } from "@/lib/seasonWeeks";
import SeasonSelector from "./SeasonSelector";
import Stepper from "./Stepper";
import ThisWeekButton from "./ThisWeekButton";

interface WeekPickerProps {
  league: LeagueRuntimeConfig;
  value: SeasonWeek;
  // The week being played now, for the button that goes back to it.
  current: SeasonWeek | null;
  onChange: (value: SeasonWeek) => void;
}

// Picks a week of a season.
const WeekPicker: React.FC<WeekPickerProps> = ({
  league,
  value,
  current,
  onChange,
}) => {
  const { previous, next } = getAdjacentWeeks(league, value);
  const weeks = weekNumbers(league.numberOfWeeks.get(value.seasonType) ?? 1);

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
      <SeasonSelector league={league} value={value} onChange={onChange} />
      <ThisWeekButton value={value} current={current} onChange={onChange} />
    </div>
  );
};

export default WeekPicker;
