import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import { LeagueId, LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { LeagueOrderPrefs } from "@/lib/leagues/leagueOrder";

interface LeagueOrderMenuProps {
  // Every league in the person's own order (or the default), not the
  // in-season order.
  savedOrder: LeagueRuntimeConfig[];
  // The leagues to list, in the same order: the ones that have a header tab.
  leagues: LeagueRuntimeConfig[];
  inSeasonIds: Set<LeagueId> | null;
  prefs: LeagueOrderPrefs;
  hasSavedPrefs: boolean;
  setPrefs: (prefs: LeagueOrderPrefs) => void;
  resetPrefs: () => void;
}

// Swaps a listed league with its listed neighbour. The swap happens in the
// full order, so leagues the menu doesn't list keep their places.
function swapListedLeagues(
  allIds: LeagueId[],
  listedIds: LeagueId[],
  index: number,
  offset: -1 | 1,
): LeagueId[] {
  const from = allIds.indexOf(listedIds[index]);
  const to = allIds.indexOf(listedIds[index + offset]);
  if (from < 0 || to < 0) {
    return allIds;
  }
  const next = [...allIds];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

const LeagueOrderMenu: React.FC<LeagueOrderMenuProps> = ({
  savedOrder,
  leagues,
  inSeasonIds,
  prefs,
  hasSavedPrefs,
  setPrefs,
  resetPrefs,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const allIds = savedOrder.map((league) => league.id);
  const listedIds = leagues.map((league) => league.id);
  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= listedIds.length) {
      return;
    }
    setPrefs({
      ...prefs,
      order: swapListedLeagues(allIds, listedIds, index, offset),
    });
    // The row moves in the page, which can drop focus; put it back on the
    // same arrow so the next key press keeps moving the same league.
    const selector = `[data-move="${listedIds[index]}:${offset}"]`;
    requestAnimationFrame(() => {
      containerRef.current?.querySelector<HTMLButtonElement>(selector)?.focus();
    });
  };
  // aria-disabled instead of disabled keeps the arrow focusable when it
  // reaches the end of the list.
  const arrowClass =
    "p-1 rounded-md hover:bg-sky-100 dark:hover:bg-neutral-700 aria-disabled:opacity-30 aria-disabled:hover:bg-transparent aria-disabled:cursor-default";

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title="Reorder leagues"
        className="p-1 inline-flex items-center gap-1 rounded-md font-medium transition-colors duration-200 hover:text-white"
      >
        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Reorder</span>
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="League order"
          className="absolute right-0 sm:left-0 sm:right-auto z-20 mt-1 w-64 p-3 space-y-3 rounded-md border border-gray-300 dark:border-gray-500 bg-sky-50 dark:bg-neutral-800 text-gray-900 dark:text-white shadow-lg"
        >
          <div className="font-bold">League order</div>
          <ol className="space-y-1">
            {leagues.map((league, index) => (
              <li
                key={league.id}
                className="flex items-center justify-between gap-2"
              >
                <span>
                  {league.label}
                  {inSeasonIds?.has(league.id) ? (
                    <span className="ml-2 text-xs text-gray-600 dark:text-gray-300">
                      in season
                    </span>
                  ) : null}
                </span>
                <span className="flex">
                  <button
                    type="button"
                    data-move={`${league.id}:-1`}
                    onClick={() => move(index, -1)}
                    aria-disabled={index === 0}
                    aria-label={`Move ${league.label} up`}
                    className={arrowClass}
                  >
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-move={`${league.id}:1`}
                    onClick={() => move(index, 1)}
                    aria-disabled={index === leagues.length - 1}
                    aria-label={`Move ${league.label} down`}
                    className={arrowClass}
                  >
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={prefs.alwaysUseMyOrder}
              onChange={(event) =>
                setPrefs({ ...prefs, alwaysUseMyOrder: event.target.checked })
              }
            />
            <span>Always use my order</span>
          </label>
          <p className="text-xs text-gray-600 dark:text-gray-300">
            {prefs.alwaysUseMyOrder
              ? "The tabs stay in this order all year."
              : "Leagues in season move to the front, in this order."}{" "}
            Saved in this browser only.
          </p>
          <button
            type="button"
            onClick={resetPrefs}
            disabled={!hasSavedPrefs}
            className="text-sm underline disabled:no-underline disabled:opacity-40"
          >
            Reset to default
          </button>
        </div>
      )}
    </div>
  );
};

export default LeagueOrderMenu;
