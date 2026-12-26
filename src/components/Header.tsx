import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { leaguesUrl } from "@/lib/api/client";
import {
  buildLeagueConfigs,
  getFallbackLeagueMetadata,
} from "@/lib/leagues/leagueConfig";
import { LeagueMetadata } from "@/types/api-contract";
import { useLeagueOrder } from "./hooks/useLeagueOrder";
import LeagueOrderMenu from "./LeagueOrderMenu";

const Header: React.FC = () => {
  const { data: leaguesMetadata } = useSWR<LeagueMetadata[]>(
    leaguesUrl(),
    fetcher,
  );
  const leagueOrder = useLeagueOrder(
    buildLeagueConfigs(leaguesMetadata ?? getFallbackLeagueMetadata()),
  );
  const leagueLinks = leagueOrder.ordered
    .filter((league) => league.showInHeader)
    .map((league) => ({ label: league.label, href: league.path }));
  const links = [{ label: "Dashboard", href: "/" }, ...leagueLinks];

  const pathname = usePathname();

  // The row slides sideways on narrow phones, so bring the current tab into
  // view, also when the saved order moves it.
  const currentTabRef = useRef<HTMLAnchorElement>(null);
  const tabOrder = links.map((link) => link.href).join(" ");
  useEffect(() => {
    currentTabRef.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [pathname, tabOrder]);

  return (
    <>
      <div className="relative flex items-start justify-between p-1 font-mono bg-sky-200 dark:bg-neutral-800 border border-b-0 border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white">
        <div>
          <div className="p-1 text-4xl font-extrabold">Tallyo</div>
          <div className="p-1">A simple scoreboard</div>
        </div>
        <LeagueOrderMenu
          savedOrder={leagueOrder.savedOrder}
          leagues={leagueOrder.savedOrder.filter(
            (league) => league.showInHeader,
          )}
          inSeasonIds={leagueOrder.inSeasonIds}
          prefs={leagueOrder.prefs}
          hasSavedPrefs={leagueOrder.hasSavedPrefs}
          setPrefs={leagueOrder.setPrefs}
          resetPrefs={leagueOrder.resetPrefs}
        />
      </div>
      {/* Its own block rather than part of the one above, so it can stay at
          the top for the whole page. Above the standings' sticky cells (z-20)
          and below the league order panel (z-40). */}
      <nav
        aria-label="Leagues"
        className="sticky top-0 z-30 flex overflow-x-auto font-mono bg-sky-200 dark:bg-neutral-800 border border-t-0 border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white"
      >
        {links.map((link) => {
          const isCurrent = pathname === link.href;
          return (
            <Link
              key={link.href}
              ref={isCurrent ? currentTabRef : undefined}
              href={link.href}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center px-3 font-medium touch-manipulation transition-colors duration-200 focus-visible:-outline-offset-2 ${
                isCurrent
                  ? "bg-sky-900 text-white dark:bg-sky-200 dark:text-gray-900"
                  : "hover:bg-sky-300 dark:hover:bg-neutral-700"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
};

export default Header;
