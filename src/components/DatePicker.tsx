import Stepper from "./Stepper";

interface DatePickerProps {
  // Days with games as ISO dates, oldest first, with how each one reads.
  dates: Map<string, string>;
  value: string;
  // The game day closest to today, and whether it is today.
  closestDate: string;
  isClosestToday: boolean;
  onChange: (date: string) => void;
}

const DatePicker: React.FC<DatePickerProps> = ({
  dates,
  value,
  closestDate,
  isClosestToday,
  onChange,
}) => {
  const isoDates = Array.from(dates.keys());
  const position = isoDates.indexOf(value);
  const previous = position > 0 ? isoDates[position - 1] : undefined;
  const next = position >= 0 ? isoDates[position + 1] : undefined;

  return (
    <div className="flex flex-wrap gap-2 pb-2">
      <Stepper
        unit="game day"
        options={isoDates}
        displayMap={dates}
        value={value}
        minWidth="min-w-68"
        onChange={onChange}
        onPrevious={previous ? () => onChange(previous) : undefined}
        onNext={next ? () => onChange(next) : undefined}
      />
      <button
        type="button"
        disabled={value === closestDate}
        onClick={() => onChange(closestDate)}
        className="min-h-11 px-2 rounded-lg border border-gray-500 cursor-pointer touch-manipulation hover:bg-sky-100 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-default disabled:hover:bg-transparent"
      >
        {isClosestToday ? "Today" : "Closest day"}
      </button>
    </div>
  );
};

export default DatePicker;
