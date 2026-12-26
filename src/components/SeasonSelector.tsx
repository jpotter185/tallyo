import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { SeasonWeek } from "@/lib/seasonWeeks";
import Selector from "./Selector";

interface SeasonSelectorProps {
  league: LeagueRuntimeConfig;
  value: SeasonWeek;
  onChange: (value: SeasonWeek) => void;
}

// Picks a year and a part of its season in one go.
const SeasonSelector: React.FC<SeasonSelectorProps> = ({
  league,
  value,
  onChange,
}) => {
  const seasonTypes = Array.from(league.seasonTypes.keys());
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
  );
};

export default SeasonSelector;
