import { ChevronDown } from "lucide-react";

interface CollapsableSectionProps {
  title: string;
  isOpen: boolean;
  // Small is for sections inside a game or a table of standings.
  size?: "large" | "small";
  onToggle: () => void;
}

const CollapsableSection: React.FC<CollapsableSectionProps> = ({
  title,
  onToggle,
  isOpen,
  size = "large",
}) => {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      className={`flex w-full items-center justify-between px-2 font-bold cursor-pointer touch-manipulation focus-visible:-outline-offset-2 ${
        size === "large" ? "py-2 text-2xl mb-4" : "min-h-11"
      }`}
      onClick={onToggle}
    >
      <span>{title}</span>
      <ChevronDown
        textAnchor="end"
        className={`w-5 h-5  transition-transform duration-300 ${
          isOpen ? "rotate-180" : ""
        }`}
      ></ChevronDown>
    </button>
  );
};
export default CollapsableSection;
