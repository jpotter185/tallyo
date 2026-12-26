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
    <select
      aria-label={label}
      value={currentValue}
      onChange={(e) => setCurrentValue(e.target.value)}
      className="w-full border border-gray-500 min-h-11 px-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700"
    >
      {data.map((entry) => (
        <option key={entry} value={entry}>
          {displayMap.get(entry) ?? entry}
        </option>
      ))}
    </select>
  );
};

export default Selector;
