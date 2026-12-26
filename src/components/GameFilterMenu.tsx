import { GameFilter } from "./hooks/useGameFilter";
import Selector from "./Selector";

interface GameFilterMenuProps {
  filter: GameFilter;
}

// Picks which games of a week to list.
const GameFilterMenu: React.FC<GameFilterMenuProps> = ({ filter }) => (
  <div className="pb-2 sm:max-w-72">
    <Selector
      label="Filter"
      data={filter.options.map(({ value }) => value)}
      displayMap={
        new Map(filter.options.map(({ value, label }) => [value, label]))
      }
      currentValue={filter.value}
      setCurrentValue={filter.onChange}
    />
  </div>
);

export default GameFilterMenu;
