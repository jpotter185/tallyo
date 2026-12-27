import { useState } from "react";
import { HeaderConstants } from "../types/StandingsConstants";
import { StandingsGroup, StandingsTeam } from "@/types/api-contract";
import { StandingsLayout } from "@/lib/leagues/leagueConfig";
import CollapsableSection from "./CollapsableSection";
import PlayoffMark, { PlayoffKey } from "./PlayoffMark";
import TeamLogo from "./TeamLogo";

interface StandingsProps {
  standings: StandingsGroup[];
  error?: Error;
  isLoading: boolean;
  league: string;
  layout: StandingsLayout;
}

type SortDirection = "asc" | "desc";

type StandingsColumn = {
  id: string;
  header: { long: string; short: string };
  render: (team: StandingsTeam) => React.ReactNode;
  sticky: boolean;
  sortValue?: (team: StandingsTeam) => string | number;
};

type StandingsRow = {
  team: StandingsTeam;
  tag?: string;
  isEmphasized?: boolean;
};

type StandingsSection = {
  key: string;
  title?: string;
  rows: StandingsRow[];
};

type StandingsProfile = {
  title: string;
  columns: StandingsColumn[];
  sortScope: "global" | "section";
  buildSections: (standing: StandingsGroup) => StandingsSection[];
};

// ESPN stat keys vary by league/endpoint; return the first non-empty value.
const stat = (team: StandingsTeam, ...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = team.stats?.[key];
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return undefined;
};

const parseSortableNumber = (value: string | number | undefined): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
  }
  if (!value) {
    return Number.NEGATIVE_INFINITY;
  }
  const cleaned = value.replace(/[^0-9.+-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
};

const getPointsPerGame = (
  points: string | undefined,
  gamesPlayed: string | undefined,
): number | null => {
  const pointsValue = parseSortableNumber(points);
  const gamesPlayedValue = parseSortableNumber(gamesPlayed);
  if (!Number.isFinite(pointsValue) || !Number.isFinite(gamesPlayedValue)) {
    return null;
  }
  if (gamesPlayedValue <= 0) {
    return null;
  }
  return pointsValue / gamesPlayedValue;
};

const getPointsValue = (team: StandingsTeam): number => {
  const parsed = Number(stat(team, "points"));
  return Number.isFinite(parsed) ? parsed : -1;
};

const getPlayoffSeedValue = (team: StandingsTeam): number => {
  const parsed = Number(stat(team, "playoffseed") || team.seed);
  return Number.isFinite(parsed) ? parsed : 999;
};

const TEAM_COLUMN: StandingsColumn = {
  id: "team",
  header: HeaderConstants.TeamName,
  render: (team) => (
    <span className="flex shrink-0 items-center gap-1">
      <TeamLogo logo={team.logo} />
      <span className="flex flex-col items-start leading-tight">
        {team.abbreviation}
        <PlayoffMark team={team} />
      </span>
    </span>
  ),
  sticky: true,
  sortValue: (team) => team.abbreviation || team.name || "",
};

const RANK_COLUMN: StandingsColumn = {
  id: "rank",
  header: HeaderConstants.Rank,
  render: (team) => team.seed || stat(team, "playoffseed") || "-",
  sticky: false,
  sortValue: (team) =>
    parseSortableNumber(team.seed || stat(team, "playoffseed")),
};

// A phone fits about five columns beside the team, so each list starts with
// the ones people look for first and the rest take a sideways swipe.
const NHL_COLUMNS: StandingsColumn[] = [
  {
    id: "points",
    header: { long: "Points", short: "PTS" },
    render: (t) => stat(t, "points") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "points")),
  },
  {
    id: "gp",
    header: { long: "Games Played", short: "GP" },
    render: (t) => stat(t, "gamesplayed") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "gamesplayed")),
  },
  {
    id: "record",
    header: HeaderConstants.OverallRecord,
    // ESPN adds the points here, which have a column of their own.
    render: (t) =>
      (stat(t, "total") || t.record)?.replace(/,\s*\d+ PTS$/, "") || "-",
    sticky: false,
  },
  {
    id: "diff",
    header: HeaderConstants.Differential,
    render: (t) => stat(t, "pointdifferential", "pointsdiff") || "-",
    sticky: false,
    sortValue: (t) =>
      parseSortableNumber(stat(t, "pointdifferential", "pointsdiff")),
  },
  {
    id: "streak",
    header: { long: "Streak", short: "STRK" },
    render: (t) => stat(t, "streak") ?? "-",
    sticky: false,
  },
  {
    id: "last10",
    header: { long: "Last 10", short: "L10" },
    render: (t) => stat(t, "lasttengames")?.replace(/,\s*0 PTS$/, "") ?? "-",
    sticky: false,
  },
  {
    id: "ppg",
    header: { long: "Points Per Game", short: "PPG" },
    render: (t) => {
      const ppg = getPointsPerGame(stat(t, "points"), stat(t, "gamesplayed"));
      return ppg === null ? "-" : ppg.toFixed(2);
    },
    sticky: false,
    sortValue: (t) =>
      getPointsPerGame(stat(t, "points"), stat(t, "gamesplayed")) ??
      Number.NEGATIVE_INFINITY,
  },
  {
    id: "gf",
    header: { long: "Goals For", short: "GF" },
    render: (t) => stat(t, "pointsfor") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "pointsfor")),
  },
  {
    id: "ga",
    header: { long: "Goals Against", short: "GA" },
    render: (t) => stat(t, "pointsagainst") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "pointsagainst")),
  },
];

const BASE_COLUMNS: StandingsColumn[] = [
  {
    id: "record",
    header: HeaderConstants.OverallRecord,
    render: (t) => t.record || stat(t, "total"),
    sticky: false,
  },
  {
    id: "diff",
    header: HeaderConstants.Differential,
    render: (t) => t.differential,
    sticky: false,
    sortValue: (t) => parseSortableNumber(t.differential),
  },
  {
    id: "vsconf",
    header: HeaderConstants.ConferenceRecord,
    render: (t) => stat(t, "vsconf"),
    sticky: false,
  },
  {
    id: "pf",
    header: HeaderConstants.PointsFor,
    render: (t) => stat(t, "pointsfor"),
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "pointsfor")),
  },
  {
    id: "pa",
    header: HeaderConstants.PointsAgainst,
    render: (t) => stat(t, "pointsagainst"),
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "pointsagainst")),
  },
];

const NFL_EXTRA_COLUMNS: StandingsColumn[] = [
  {
    id: "wp",
    header: HeaderConstants.WinPercentage,
    render: (t) => stat(t, "winpercent"),
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "winpercent")),
  },
  {
    id: "vsdiv",
    header: HeaderConstants.DivisionRecord,
    render: (t) => stat(t, "vsdiv"),
    sticky: false,
  },
];

const MLS_COLUMNS: StandingsColumn[] = [
  {
    id: "points",
    header: { long: "Points", short: "PTS" },
    render: (t) => stat(t, "points", "pts") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "points", "pts")),
  },
  {
    id: "gp",
    header: { long: "Games Played", short: "GP" },
    render: (t) => stat(t, "gamesplayed", "gamesPlayed") ?? "-",
    sticky: false,
    sortValue: (t) =>
      parseSortableNumber(stat(t, "gamesplayed", "gamesPlayed")),
  },
  {
    id: "record",
    header: HeaderConstants.OverallRecord,
    render: (t) => t.record || stat(t, "total") || "-",
    sticky: false,
  },
  {
    id: "diff",
    header: HeaderConstants.Differential,
    render: (t) =>
      t.differential || stat(t, "pointdifferential", "pointsdiff") || "-",
    sticky: false,
    sortValue: (t) =>
      parseSortableNumber(
        t.differential || stat(t, "pointdifferential", "pointsdiff"),
      ),
  },
  {
    id: "ppg",
    header: { long: "Points Per Game", short: "PPG" },
    render: (t) => {
      const ppg = getPointsPerGame(
        stat(t, "points", "pts"),
        stat(t, "gamesplayed", "gamesPlayed"),
      );
      return ppg === null ? "-" : ppg.toFixed(2);
    },
    sticky: false,
    sortValue: (t) =>
      getPointsPerGame(
        stat(t, "points", "pts"),
        stat(t, "gamesplayed", "gamesPlayed"),
      ) ?? Number.NEGATIVE_INFINITY,
  },
  {
    id: "gf",
    header: { long: "Goals For", short: "GF" },
    render: (t) => stat(t, "goalsfor", "goalsFor", "pointsfor") ?? "-",
    sticky: false,
    sortValue: (t) =>
      parseSortableNumber(stat(t, "goalsfor", "goalsFor", "pointsfor")),
  },
  {
    id: "ga",
    header: { long: "Goals Against", short: "GA" },
    render: (t) =>
      stat(t, "goalsagainst", "goalsAgainst", "pointsagainst") ?? "-",
    sticky: false,
    sortValue: (t) =>
      parseSortableNumber(
        stat(t, "goalsagainst", "goalsAgainst", "pointsagainst"),
      ),
  },
];

// Classic baseball table: W L PCT GB Home Road STRK L10.
const MLB_COLUMNS: StandingsColumn[] = [
  {
    id: "wins",
    header: { long: "Wins", short: "W" },
    render: (t) => stat(t, "wins") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "wins")),
  },
  {
    id: "losses",
    header: { long: "Losses", short: "L" },
    render: (t) => stat(t, "losses") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "losses")),
  },
  {
    id: "pct",
    header: { long: "Win Percentage", short: "PCT" },
    render: (t) => stat(t, "winpercent") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "winpercent")),
  },
  {
    id: "gb",
    header: { long: "Games Behind", short: "GB" },
    render: (t) => stat(t, "gamesbehind") ?? "-",
    sticky: false,
    sortValue: (t) => parseSortableNumber(stat(t, "gamesbehind")),
  },
  {
    id: "streak",
    header: { long: "Streak", short: "STRK" },
    render: (t) => stat(t, "streak") ?? "-",
    sticky: false,
  },
  {
    id: "last10",
    header: { long: "Last 10", short: "L10" },
    render: (t) => stat(t, "lasttengames") ?? "-",
    sticky: false,
  },
  {
    id: "home",
    header: { long: "Home Record", short: "HOME" },
    render: (t) => stat(t, "home") ?? "-",
    sticky: false,
  },
  {
    id: "road",
    header: { long: "Road Record", short: "ROAD" },
    render: (t) => stat(t, "road") ?? "-",
    sticky: false,
  },
];

const buildFlatSections = (standing: StandingsGroup): StandingsSection[] => [
  {
    key: `${standing.groupName}-all`,
    rows: standing.teams.map((team) => ({ team })),
  },
];

const buildNhlSections = (standing: StandingsGroup): StandingsSection[] => {
  const groups = new Map<string, StandingsTeam[]>();
  for (const team of standing.teams) {
    const division = team.division || "Other";
    if (!groups.has(division)) {
      groups.set(division, []);
    }
    groups.get(division)?.push(team);
  }

  const divisionEntries = Array.from(groups.entries()).map(
    ([division, teams]) => {
      const sortedTeams = [...teams].sort((a, b) => {
        const pointsDiff = getPointsValue(b) - getPointsValue(a);
        if (pointsDiff !== 0) {
          return pointsDiff;
        }
        return getPlayoffSeedValue(a) - getPlayoffSeedValue(b);
      });
      return { division, teams: sortedTeams };
    },
  );

  const labels = new Map<string, string>();
  for (const division of divisionEntries) {
    division.teams.slice(0, 3).forEach((team, index) => {
      labels.set(team.id, `Div${index + 1}`);
    });
  }

  const wildcardCandidates = divisionEntries
    .flatMap((division) => division.teams.slice(3))
    .sort((a, b) => {
      const pointsDiff = getPointsValue(b) - getPointsValue(a);
      if (pointsDiff !== 0) {
        return pointsDiff;
      }
      return getPlayoffSeedValue(a) - getPlayoffSeedValue(b);
    });
  wildcardCandidates.slice(0, 2).forEach((team, index) => {
    labels.set(team.id, `WC${index + 1}`);
  });

  return divisionEntries.map((division) => ({
    key: `${standing.groupName}-${division.division}`,
    title: division.division,
    rows: division.teams.map((team) => {
      const tag = labels.get(team.id);
      return {
        team,
        tag,
        isEmphasized: !!tag,
      };
    }),
  }));
};

// Division sections (e.g. AL East) within each conference group, best
// win percentage first.
const buildDivisionSections = (
  standing: StandingsGroup,
): StandingsSection[] => {
  const groups = new Map<string, StandingsTeam[]>();
  for (const team of standing.teams) {
    const division = team.division || "Other";
    if (!groups.has(division)) {
      groups.set(division, []);
    }
    groups.get(division)?.push(team);
  }

  return Array.from(groups.entries()).map(([division, teams]) => ({
    key: `${standing.groupName}-${division}`,
    title: division,
    rows: [...teams]
      .sort(
        (a, b) =>
          parseSortableNumber(stat(b, "winpercent")) -
          parseSortableNumber(stat(a, "winpercent")),
      )
      .map((team) => ({ team })),
  }));
};

const getProfile = (
  layout: StandingsLayout,
  league: string,
): StandingsProfile => {
  if (layout === "mlb") {
    return {
      title: "MLB Standings",
      columns: [TEAM_COLUMN, ...MLB_COLUMNS],
      sortScope: "section",
      buildSections: buildDivisionSections,
    };
  }

  if (layout === "nhl") {
    return {
      title: "NHL Playoff Standings",
      columns: [TEAM_COLUMN, ...NHL_COLUMNS],
      sortScope: "section",
      buildSections: buildNhlSections,
    };
  }

  if (layout === "nfl") {
    return {
      title: "NFL Standings",
      columns: [
        RANK_COLUMN,
        TEAM_COLUMN,
        BASE_COLUMNS[0],
        NFL_EXTRA_COLUMNS[0],
        BASE_COLUMNS[1],
        NFL_EXTRA_COLUMNS[1],
        ...BASE_COLUMNS.slice(2),
      ],
      sortScope: "global",
      buildSections: buildFlatSections,
    };
  }

  if (layout === "mls") {
    return {
      title: "MLS Standings",
      columns: [TEAM_COLUMN, ...MLS_COLUMNS],
      sortScope: "global",
      buildSections: buildFlatSections,
    };
  }

  return {
    title: `${league} Standings`,
    columns: [RANK_COLUMN, TEAM_COLUMN, ...BASE_COLUMNS],
    sortScope: "global",
    buildSections: buildFlatSections,
  };
};

const ColumnTitle: React.FC<{ header: StandingsColumn["header"] }> = ({
  header,
}) => (
  <>
    <span className="hidden md:inline">{header.long}</span>
    <span className="md:hidden">{header.short}</span>
  </>
);

const Standings: React.FC<StandingsProps> = ({
  standings,
  error,
  isLoading,
  league,
  layout,
}) => {
  const profile = getProfile(layout, league);
  const [openStandings, setOpenStandings] = useState<{ [id: string]: boolean }>(
    {},
  );
  const [sortByScope, setSortByScope] = useState<
    Record<string, { columnId: string; direction: SortDirection }>
  >({});

  // Two conferences fit open; a dozen college ones are easier to pick from
  // closed.
  const isGroupOpen = (id: string) =>
    openStandings[id] ?? standings.length <= 2;

  const toggleOpenStandings = (id: string) => {
    setOpenStandings((prev) => ({ ...prev, [id]: !isGroupOpen(id) }));
  };

  const getSortState = (scopeKey: string) => sortByScope[scopeKey] ?? null;

  const toggleSort = (columnId: string, scopeKey: string) => {
    setSortByScope((prev) => {
      const current = prev[scopeKey];
      const next = { ...prev };
      if (!current || current.columnId !== columnId) {
        next[scopeKey] = { columnId, direction: "desc" };
        return next;
      }
      if (current.direction === "desc") {
        next[scopeKey] = { columnId, direction: "asc" };
        return next;
      }
      delete next[scopeKey];
      return next;
    });
  };

  const getSortedRows = (rows: StandingsRow[], scopeKey: string) => {
    const sortState = getSortState(scopeKey);
    if (!sortState) {
      return rows;
    }

    const sortColumn = profile.columns.find(
      (col) => col.id === sortState.columnId,
    );
    if (!sortColumn?.sortValue) {
      return rows;
    }

    const sorted = [...rows].sort((a, b) => {
      const aValue = sortColumn.sortValue!(a.team);
      const bValue = sortColumn.sortValue!(b.team);
      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }
      return String(aValue).localeCompare(String(bValue));
    });

    return sortState.direction === "desc" ? sorted.reverse() : sorted;
  };

  return (
    <div className="reading-text p-2">
      <h2 className="sr-only">{profile.title}</h2>
      {isLoading && <div>Loading...</div>}
      {error && (
        <div role="alert">
          {standings.length > 0
            ? "Couldn't update the standings, so they may be old."
            : "Couldn't load the standings."}
        </div>
      )}
      <PlayoffKey teams={standings.flatMap(({ teams }) => teams)} />
      {standings.map((standing) => (
        <div key={standing.groupName}>
          <CollapsableSection
            title={standing.groupName}
            size="small"
            isOpen={isGroupOpen(standing.groupName)}
            onToggle={() => toggleOpenStandings(standing.groupName)}
          />
          {isGroupOpen(standing.groupName) &&
            profile.buildSections(standing).map((section) => {
              const scopeKey =
                profile.sortScope === "global" ? "global" : section.key;
              const sortState = getSortState(scopeKey);

              return (
                <div key={section.key} className="overflow-x-auto pb-3">
                  {/* The cells draw the lines, since shared table borders can
                      come out doubled under the headings in Safari. */}
                  <table className="w-full border-separate border-spacing-0 whitespace-nowrap">
                    {section.title && (
                      <caption className="p-1.5 text-left font-bold">
                        <span className="sticky left-1.5 inline-block">
                          {section.title}
                        </span>
                      </caption>
                    )}
                    <thead>
                      <tr>
                        {profile.columns.map((col) => {
                          const isSorted = sortState?.columnId === col.id;
                          return (
                            <th
                              key={col.id}
                              scope="col"
                              aria-sort={
                                isSorted
                                  ? sortState.direction === "desc"
                                    ? "descending"
                                    : "ascending"
                                  : undefined
                              }
                              className={`border-b border-gray-500 px-1.5 text-[0.8125em] md:whitespace-normal md:text-[1em] ${
                                col.sticky
                                  ? "sticky left-0 z-20 bg-sky-50 dark:bg-neutral-800 text-left"
                                  : "text-right"
                              }`}
                            >
                              {col.sortValue ? (
                                <button
                                  type="button"
                                  onClick={() => toggleSort(col.id, scopeKey)}
                                  className={`min-h-11 min-w-full cursor-pointer touch-manipulation ${
                                    col.sticky ? "text-left" : "text-right"
                                  }`}
                                >
                                  <ColumnTitle header={col.header} />
                                  {isSorted &&
                                    (sortState.direction === "desc"
                                      ? " ▼"
                                      : " ▲")}
                                </button>
                              ) : (
                                <ColumnTitle header={col.header} />
                              )}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {getSortedRows(section.rows, scopeKey).map((row) => (
                        <tr
                          key={row.team.id}
                          className={row.isEmphasized ? "font-medium" : ""}
                        >
                          {profile.columns.map((col) => (
                            <td
                              key={col.id}
                              className={`h-11 border-b border-gray-300 dark:border-gray-500 px-1.5 ${
                                col.sticky
                                  ? "sticky left-0 z-10 bg-sky-50 dark:bg-neutral-800"
                                  : "text-right tabular-nums"
                              }`}
                            >
                              {col.id === "team" ? (
                                <span className="flex w-max max-w-[45vw] flex-wrap items-center gap-1.5 font-bold">
                                  {col.render(row.team)}
                                  {row.tag && (
                                    <span className="shrink-0 rounded-sm border border-gray-500 px-1 text-[0.8125em] font-normal">
                                      {row.tag}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                col.render(row.team)
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
};

export default Standings;
