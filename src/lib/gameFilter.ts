import { Game, StandingsGroup } from "@/types/api-contract";

export const ALL_GAMES = "all";
export const TOP_25 = "top25";
// Games of the Top 25 and of the league's featured conferences.
export const FEATURED = "featured";
const CONFERENCE_PREFIX = "conference:";

export interface Conference {
  // As the standings name it, like "Big Ten Conference".
  name: string;
  label: string;
  teamIds: Set<string>;
  isFeatured?: boolean;
}

export interface FilterOption {
  value: string;
  label: string;
}

// The conference a filter is for, or undefined for the other filters.
export const conferenceOf = (filter: string): string | undefined =>
  filter.startsWith(CONFERENCE_PREFIX)
    ? filter.slice(CONFERENCE_PREFIX.length)
    : undefined;

const conferenceLabel = (name: string, labels: Map<string, string>): string =>
  labels.get(name) ?? name.replace(/ Conference$/, "");

// Stands in for a picked conference in the menu until its teams are known.
export const conferenceWithoutTeams = (
  name: string,
  labels: Map<string, string>,
): Conference => ({
  name,
  label: conferenceLabel(name, labels),
  teamIds: new Set(),
});

// Conferences with a label come first, in the order of the labels. The rest are
// alphabetical, without the word "Conference".
export function listConferences(
  standings: StandingsGroup[],
  labels: Map<string, string>,
  featured?: Set<string>,
): Conference[] {
  const labelled = Array.from(labels.keys());
  const place = (name: string) =>
    labels.has(name) ? labelled.indexOf(name) : labelled.length;
  return standings
    .map(({ groupName, teams }) => ({
      name: groupName,
      label: conferenceLabel(groupName, labels),
      teamIds: new Set(teams.map(({ id }) => id)),
      isFeatured: featured?.has(groupName),
    }))
    .sort(
      (a, b) => place(a.name) - place(b.name) || a.label.localeCompare(b.label),
    );
}

const isRanked = ({ homeTeam, awayTeam }: Game): boolean =>
  !!homeTeam.ranking || !!awayTeam.ranking;

const hasTop25 = (games: Game[]): boolean =>
  games.length === 0 || games.some(isRanked);

const hasTeamFrom = (
  { homeTeam, awayTeam }: Game,
  conference: Conference,
): boolean =>
  [homeTeam, awayTeam].some(({ teamKey }) =>
    conference.teamIds.has(String(teamKey.teamId)),
  );

// Top 25 is left out when none of the games has a ranking, because Tallyo
// doesn't know the rankings of every week. It stays until games have loaded, so
// a saved choice doesn't flip to another and back.
export function listFilterOptions(
  games: Game[],
  conferences: Conference[],
  hasFeatured = false,
): FilterOption[] {
  const hasRankings = hasTop25(games);
  return [
    ...(hasFeatured
      ? [{ value: FEATURED, label: "Top 25 and big conferences" }]
      : []),
    { value: ALL_GAMES, label: "All games" },
    ...(hasRankings ? [{ value: TOP_25, label: "Top 25" }] : []),
    ...conferences.map(({ name, label }) => ({
      value: `${CONFERENCE_PREFIX}${name}`,
      label,
    })),
  ];
}

// Games with at least one team that fits the filter. Every game for a filter
// that isn't known, like one saved for a conference that no longer exists.
export function filterGames(
  games: Game[],
  filter: string,
  conferences: Conference[],
): Game[] {
  if (filter === TOP_25) {
    return games.filter(isRanked);
  }
  if (filter === FEATURED) {
    const featured = conferences.filter(({ isFeatured }) => isFeatured);
    return games.filter(
      (game) =>
        isRanked(game) ||
        featured.some((conference) => hasTeamFrom(game, conference)),
    );
  }
  const picked = conferenceOf(filter);
  const conference = conferences.find(({ name }) => name === picked);
  return conference
    ? games.filter((game) => hasTeamFrom(game, conference))
    : games;
}

export interface ResolvedFilter {
  value: string;
  // What's used when nothing was picked.
  defaultValue: string;
  options: FilterOption[];
  conferences: Conference[];
  // True while the conferences' teams aren't known yet.
  isLoading: boolean;
}

// Which filter to use for these games, and which to offer. `remembered` is the
// one picked last, or null. Standings are undefined until they load.
export function resolveFilter(
  remembered: string | null,
  games: Game[],
  standings: StandingsGroup[] | undefined,
  hasStandingsError: boolean,
  labels: Map<string, string>,
  featured?: Set<string>,
): ResolvedFilter {
  const defaultValue = featured ? FEATURED : ALL_GAMES;
  const wanted =
    remembered && (remembered !== TOP_25 || hasTop25(games))
      ? remembered
      : defaultValue;

  // Until the standings load, a picked conference shows no games rather than
  // every game, and the featured games are only the Top 25's.
  const conference = conferenceOf(wanted);
  const isLoading =
    (!!conference || wanted === FEATURED) && !standings && !hasStandingsError;
  const conferences =
    isLoading && conference
      ? [conferenceWithoutTeams(conference, labels)]
      : listConferences(standings ?? [], labels, featured);
  // All the games, rather than an empty page, on a day with no featured ones.
  const hasFeatured =
    !!featured &&
    (isLoading ||
      (!!standings &&
        (games.length === 0 ||
          filterGames(games, FEATURED, conferences).length > 0)));
  const options = listFilterOptions(games, conferences, hasFeatured);
  // A remembered filter that these games don't have is still there for the
  // next week.
  const value =
    [wanted, defaultValue].find((filter) =>
      options.some((option) => option.value === filter),
    ) ?? ALL_GAMES;
  return { value, defaultValue, options, conferences, isLoading };
}
