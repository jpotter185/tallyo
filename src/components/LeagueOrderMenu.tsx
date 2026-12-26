import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import { LeagueId, LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { LeagueOrderPrefs, moveLeague } from "@/lib/leagues/leagueOrder";

interface LeagueOrderMenuProps {
  // The person's own order (or the default), not the in-season order.
  leagues: LeagueRuntimeConfig[];
  inSeasonIds: Set<LeagueId> | null;
  prefs: LeagueOrderPrefs;
  hasSavedPrefs: boolean;
  setPrefs: (prefs: LeagueOrderPrefs) => void;
  resetPrefs: () => void;
}

const LeagueOrderMenu: React.FC<LeagueOrderMenuProps> = ({
  leagues,
  inSeasonIds,
  prefs,
  hasSavedPrefs,
  setPrefs,
  resetPrefs,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const ids = leagues.map((league) => league.id);
  const move = (index: number, offset: -1 | 1) =>
    setPrefs({ ...prefs, order: moveLeague(ids, index, offset) });
  const arrowClass =
    "p-1 rounded-md hover:bg-sky-100 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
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
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${league.label} up`}
                    className={arrowClass}
                  >
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === leagues.length - 1}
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
