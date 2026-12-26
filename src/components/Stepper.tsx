import { ChevronLeft, ChevronRight } from "lucide-react";
import Selector from "./Selector";

interface StepperProps {
  // What one step is, in lower case, like "week" or "game day".
  unit: string;
  options: string[];
  displayMap: Map<string, string>;
  value: string;
  onChange: (value: string) => void;
  // A min-w class with room for the longest option. Without it the browser
  // cuts the text off before it lets the row wrap.
  minWidth: string;
  // Where the arrows go. Undefined turns the arrow off.
  onPrevious?: () => void;
  onNext?: () => void;
}

const arrowClass =
  "flex h-11 min-w-11 items-center justify-center rounded-lg border border-gray-500 cursor-pointer touch-manipulation hover:bg-sky-100 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-default disabled:hover:bg-transparent";

// A picker with an arrow on each side to go one step back or forward.
const Stepper: React.FC<StepperProps> = ({
  unit,
  options,
  displayMap,
  value,
  minWidth,
  onChange,
  onPrevious,
  onNext,
}) => {
  return (
    <div className={`flex flex-1 items-center gap-1 sm:flex-none ${minWidth}`}>
      <button
        type="button"
        aria-label={`Previous ${unit}`}
        disabled={!onPrevious}
        onClick={onPrevious}
        className={arrowClass}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="flex-1">
        <Selector
          label={unit.charAt(0).toUpperCase() + unit.slice(1)}
          data={options}
          displayMap={displayMap}
          currentValue={value}
          setCurrentValue={onChange}
        />
      </div>
      <button
        type="button"
        aria-label={`Next ${unit}`}
        disabled={!onNext}
        onClick={onNext}
        className={arrowClass}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
};

export default Stepper;
