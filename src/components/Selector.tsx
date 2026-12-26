import { ChevronDown } from "lucide-react";

interface SelectorProps {
  // Read out by screen readers; the picker has no visible label.
  label: string;
  data: string[];
  currentValue: string;
  setCurrentValue: (str: string) => void;
  displayMap: Map<string, string>;
}

const Selector: React.FC<SelectorProps> = ({
  label,
  data,
  currentValue,
  setCurrentValue,
  displayMap,
}) => {
  return (
    // Safari gives its own pickers a height and a position on the line that
    // differ from the buttons beside them, so this one draws its own arrow.
    <div className="relative">
      <select
        aria-label={label}
        value={currentValue}
        onChange={(e) => setCurrentValue(e.target.value)}
        className="block h-11 w-full appearance-none border border-gray-500 pl-2 pr-6.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700"
      >
        {data.map((entry) => (
          <option key={entry} value={entry}>
            {displayMap.get(entry) ?? entry}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-1.5 top-1/2 h-4 w-4 -translate-y-1/2"
        aria-hidden="true"
      />
    </div>
  );
};

export default Selector;
