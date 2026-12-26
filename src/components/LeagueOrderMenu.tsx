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

interface LeagueGroup {
  title: string | null;
  leagues: LeagueRuntimeConfig[];
}

// Swaps a listed league with its neighbour in the same group. The swap
// happens in the full order, so every other league keeps its place.
function swapLeagues(
  allIds: LeagueId[],
  groupIds: LeagueId[],
  index: number,
  offset: -1 | 1,
): LeagueId[] {
  const from = allIds.indexOf(groupIds[index]);
  const to = allIds.indexOf(groupIds[index + offset]);
  if (from < 0 || to < 0) {
    return allIds;
  }
  const next = [...allIds];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// The menu lists the leagues in the order the tabs show them. While in-season
// leagues go first, a league can only move within its own group, so every
// arrow press visibly moves a tab.
function groupLeagues(
  leagues: LeagueRuntimeConfig[],
  inSeasonIds: Set<LeagueId> | null,
  alwaysUseMyOrder: boolean,
): LeagueGroup[] {
  if (alwaysUseMyOrder || !inSeasonIds) {
    return [{ title: null, leagues }];
  }
  return [
    {
      title: "In season",
      leagues: leagues.filter((league) => inSeasonIds.has(league.id)),
    },
    {
      title: "Off season",
      leagues: leagues.filter((league) => !inSeasonIds.has(league.id)),
    },
  ].filter((group) => group.leagues.length > 0);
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
    const closeOnOutsidePress = (event: PointerEvent) => {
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
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const allIds = savedOrder.map((league) => league.id);
  const groups = groupLeagues(leagues, inSeasonIds, prefs.alwaysUseMyOrder);

  const move = (groupIds: LeagueId[], index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= groupIds.length) {
      return;
    }
    setPrefs({
      ...prefs,
      order: swapLeagues(allIds, groupIds, index, offset),
    });
    // The row moves in the page, which can drop focus; put it back on the
    // same arrow so the next key press keeps moving the same league.
    const selector = `[data-move="${groupIds[index]}:${offset}"]`;
    requestAnimationFrame(() => {
      containerRef.current?.querySelector<HTMLButtonElement>(selector)?.focus();
    });
  };

  // Arrows are 44px square so they're easy to tap on a phone. aria-disabled
  // instead of disabled keeps an arrow focusable when it reaches the end.
  const arrowClass =
    "flex h-11 w-11 items-center justify-center rounded-md border border-gray-300 dark:border-gray-500 touch-manipulation hover:bg-sky-100 dark:hover:bg-neutral-700 aria-disabled:opacity-30 aria-disabled:hover:bg-transparent aria-disabled:cursor-default";

  return (
    // The wrapper isn't positioned, so the panel lines up with the header
    // (which is) instead of hanging off the screen edge.
    <div ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="min-h-11 min-w-11 px-2 inline-flex items-center justify-center gap-1 rounded-md font-medium touch-manipulation transition-colors duration-200 hover:text-white"
      >
        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Reorder</span>
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="League order"
          className="absolute left-1 right-1 sm:left-auto sm:w-72 z-40 mt-1 p-3 space-y-3 rounded-md border border-gray-300 dark:border-gray-500 bg-sky-50 dark:bg-neutral-800 text-gray-900 dark:text-white shadow-lg"
        >
          <div className="font-bold">League order</div>
          {groups.map((group) => {
            const groupIds = group.leagues.map((league) => league.id);
            return (
              <div key={group.title ?? "all"} className="space-y-1">
                {group.title ? (
                  <div className="text-xs uppercase text-gray-600 dark:text-gray-300">
                    {group.title}
                  </div>
                ) : null}
                <ol className="space-y-1">
                  {group.leagues.map((league, index) => (
                    <li
                      key={league.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span>{league.label}</span>
                      <span className="flex gap-2">
                        <button
                          type="button"
                          data-move={`${league.id}:-1`}
                          onClick={() => move(groupIds, index, -1)}
                          aria-disabled={index === 0}
                          aria-label={`Move ${league.label} up`}
                          className={arrowClass}
                        >
                          <ChevronUp className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-move={`${league.id}:1`}
                          onClick={() => move(groupIds, index, 1)}
                          aria-disabled={index === group.leagues.length - 1}
                          aria-label={`Move ${league.label} down`}
                          className={arrowClass}
                        >
                          <ChevronDown className="w-5 h-5" aria-hidden="true" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-sm min-h-11 touch-manipulation">
            <input
              type="checkbox"
              className="h-5 w-5"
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
              : "Leagues in season come first, so you reorder within each group."}{" "}
            Saved in this browser only.
          </p>
          <button
            type="button"
            onClick={resetPrefs}
            disabled={!hasSavedPrefs}
            className="min-h-11 text-sm underline touch-manipulation disabled:no-underline disabled:opacity-40"
          >
            Reset to default
          </button>
        </div>
      )}
    </div>
  );
};

export default LeagueOrderMenu;
