import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { getClosestIsoDate, isToday, parseLocalIsoDate } from "@/lib/gameDays";
import { dayFormatter } from "@/lib/format/dateFormatter";
import { SeasonWeek, getAdjacentWeeks, isSameWeek } from "@/lib/seasonWeeks";
import { BowlSeason, BowlView } from "./hooks/useBowlSeason";
import DatePicker from "./DatePicker";
import SeasonSelector from "./SeasonSelector";
import SegmentedControl from "./SegmentedControl";
import ThisWeekButton from "./ThisWeekButton";

interface BowlPickerProps {
  league: LeagueRuntimeConfig;
  season: SeasonWeek;
  // The week being played now, for the button that goes back to it.
  currentSeason: SeasonWeek | null;
  onSeasonChange: (season: SeasonWeek) => void;
  bowls: BowlSeason;
}

// Picks what to show of a postseason that is all one week: a day of it, only
// the playoff, or every game.
const BowlPicker: React.FC<BowlPickerProps> = ({
  league,
  season,
  currentSeason,
  onSeasonChange,
  bowls,
}) => {
  const { view, hasPlayoff, days, day } = bowls;
  const { previous } = getAdjacentWeeks(league, season);
  const views: { value: BowlView; label: string }[] = [
    { value: "day", label: "Day" },
    ...(hasPlayoff ? [{ value: "playoff" as const, label: "Playoff" }] : []),
    { value: "all", label: "All" },
  ];
  // No day of a season that's over is close to today.
  const isCurrent = !!currentSeason && isSameWeek(currentSeason, season);
  const closestDay =
    isCurrent && days.length > 0 ? getClosestIsoDate(days) : undefined;

  return (
    <>
      <div className="flex flex-wrap gap-2 pb-2">
        <SeasonSelector
          league={league}
          value={season}
          onChange={onSeasonChange}
        />
        <div className="h-11 min-w-48 flex-1 overflow-hidden rounded-lg border border-gray-500 sm:max-w-72">
          <SegmentedControl
            label="Show"
            options={views}
            value={view}
            onChange={bowls.setView}
          />
        </div>
        <ThisWeekButton
          value={season}
          current={currentSeason}
          onChange={onSeasonChange}
        />
      </div>
      {view === "day" && days.length > 0 && (
        <DatePicker
          dates={
            new Map(
              days.map((isoDate) => [
                isoDate,
                dayFormatter.format(parseLocalIsoDate(isoDate)),
              ]),
            )
          }
          value={day}
          closestDate={closestDay}
          isClosestToday={!!closestDay && isToday(closestDay)}
          onChange={bowls.setDay}
          onBeforeFirst={previous && (() => onSeasonChange(previous))}
        />
      )}
    </>
  );
};

export default BowlPicker;
