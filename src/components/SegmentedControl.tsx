interface SegmentedControlProps<T extends string> {
  // Read out by screen readers, to say what the buttons choose between.
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

// A row of equally wide buttons where one is always picked.
function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map((option) => {
        const isPicked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isPicked}
            onClick={() => onChange(option.value)}
            className={`min-h-11 flex-1 px-3 font-bold cursor-pointer touch-manipulation focus-visible:-outline-offset-2 ${
              isPicked
                ? "bg-sky-900 text-white dark:bg-sky-200 dark:text-gray-900"
                : "hover:bg-sky-100 dark:hover:bg-neutral-700"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
