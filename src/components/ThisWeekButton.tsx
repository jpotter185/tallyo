import { SeasonWeek, isSameWeek } from "@/lib/seasonWeeks";

interface ThisWeekButtonProps {
  value: SeasonWeek;
  // The week being played now.
  current: SeasonWeek | null;
  onChange: (value: SeasonWeek) => void;
}

// Goes back to the week being played, and hides when that's the one showing.
const ThisWeekButton: React.FC<ThisWeekButtonProps> = ({
  value,
  current,
  onChange,
}) => {
  if (!current || isSameWeek(current, value)) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={() => onChange(current)}
      className="min-h-11 px-3 rounded-lg border border-gray-500 cursor-pointer touch-manipulation hover:bg-sky-100 dark:hover:bg-neutral-700"
    >
      This week
    </button>
  );
};

export default ThisWeekButton;
