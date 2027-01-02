import { LeagueMetadata } from "@/types/api-contract";
import {
  TeamStat,
  baseballStatsToDisplay,
  basketballStatsToDisplay,
  footballStatsToDisplay,
  hockeyStatsToDisplay,
  soccerStatsToDisplay,
} from "@/lib/leagues/statDisplayMaps";

export type LeagueId = string;
export type LeagueContextMode = "season" | "date";
export type TeamOrder = "away-left" | "home-left";
export type StandingsLayout = "nfl" | "nhl" | "mlb" | "mls" | "default";
// gamePeriod is the game's own period text (like "Final/SO"), which tells a
// shootout from a second overtime when both arrive as period 5.
export type PeriodLabel = (
  period?: number | null,
  clock?: string,
  gamePeriod?: string,
) => string;

// A round of a playoff, told from the other games by what the headline says.
export interface PlayoffRound {
  title: string;
  headline: RegExp;
}

export interface LeagueRuntimeConfig {
  id: LeagueId;
  label: string;
  path: `/${string}`;
  supportsStandings: boolean;
  supportsOdds: boolean;
  supportsLiveDetails: boolean;
  supportsPlayerStats: boolean;
  teamOrder: TeamOrder;
  contextMode: LeagueContextMode;
  statsProfile?: string;
  seasonTypes: Map<string, string>;
  numberOfWeeks: Map<string, number>;
  yearOptions: string[];
  // Season types that are one long week, so their games are browsed by day.
  seasonTypesByDay: Set<string>;
  // First round first. Empty when the whole postseason is the playoff.
  playoffRounds: PlayoffRound[];
  // Set for leagues whose games can be filtered by conference and Top 25: short
  // names for the standings' conferences, with the ones to list first.
  conferenceLabels?: Map<string, string>;
  // For a league with too many games to list them all at first: the conferences,
  // as the standings name them, whose games it opens on, with those of the Top 25.
  featuredConferences?: Set<string>;
  // The stats and chances to win aren't on the games but in their details, which
  // are loaded when a game is opened.
  hasStatsInDetails: boolean;
  // Shows the chance that a live game ends on a score the league never had, and
  // marks the finished games that did.
  showsScorigami: boolean;
  statsToDisplay: TeamStat[];
  standingsLayout: StandingsLayout;
  showTimeouts: boolean;
  scoringPlayPeriodLabel: PeriodLabel;
}

const LEAGUE_ID_REGEX = /^[a-z0-9_-]+$/;

const yearOptions = [
  "2026",
  "2025",
  "2024",
  "2023",
  "2022",
  "2021",
  "2020",
  "2019",
  "2018",
  "2017",
  "2016",
  "2015",
];

// Fallbacks used when the backend's /api/v1/leagues metadata is unavailable.
const DEFAULT_LEAGUE_METADATA: LeagueMetadata[] = [
  {
    id: "mls",
    label: "MLS",
    path: "/mls",
    supportsStandings: true,
    contextMode: "date",
    supportsYearFilter: false,
    supportsWeekFilter: false,
    statsProfile: "soccer",
    teamOrder: "home-left",
    supportsOdds: false,
    supportsLiveDetails: true,
    supportsPlayerStats: false,
  },
  {
    id: "nfl",
    label: "NFL",
    path: "/nfl",
    supportsStandings: true,
    contextMode: "season",
    supportsYearFilter: true,
    supportsWeekFilter: true,
    statsProfile: "football",
    teamOrder: "away-left",
    supportsOdds: true,
    supportsLiveDetails: true,
    supportsPlayerStats: false,
  },
  {
    id: "cfb",
    label: "CFB",
    path: "/cfb",
    supportsStandings: true,
    contextMode: "season",
    supportsYearFilter: true,
    supportsWeekFilter: true,
    statsProfile: "football",
    teamOrder: "away-left",
    supportsOdds: true,
    supportsLiveDetails: true,
    supportsPlayerStats: false,
  },
  {
    id: "nhl",
    label: "NHL",
    path: "/nhl",
    supportsStandings: true,
    contextMode: "date",
    supportsYearFilter: false,
    supportsWeekFilter: false,
    statsProfile: "hockey",
    teamOrder: "away-left",
    supportsOdds: false,
    supportsLiveDetails: true,
    supportsPlayerStats: false,
  },
  {
    id: "mlb",
    label: "MLB",
    path: "/mlb",
    supportsStandings: true,
    contextMode: "date",
    supportsYearFilter: false,
    supportsWeekFilter: false,
    statsProfile: "baseball",
    teamOrder: "away-left",
    supportsOdds: true,
    supportsLiveDetails: true,
    supportsPlayerStats: true,
  },
  {
    id: "cbb",
    label: "CBB",
    path: "/cbb",
    supportsStandings: true,
    contextMode: "date",
    supportsYearFilter: false,
    supportsWeekFilter: false,
    statsProfile: "basketball",
    teamOrder: "away-left",
    supportsOdds: true,
    supportsLiveDetails: true,
    supportsPlayerStats: true,
  },
];

// ESPN names the round before or after the bowl, and has shortened the playoff's
// name in some years: "College Football Playoff Quarterfinal at the Rose Bowl",
// "Goodyear Cotton Bowl Classic - CFP Semifinal" and, once, "CFB Semifinal". The FCS championship shares
// the postseason but isn't part of this playoff.
const collegePlayoffRound = (title: string, round: string): PlayoffRound => ({
  title,
  headline: new RegExp(`(College Football Playoff|CFP|CFB) ${round}`, "i"),
});

interface LeaguePreset {
  seasonTypes?: Map<string, string>;
  numberOfWeeks?: Map<string, number>;
  yearOptions?: string[];
  seasonTypesByDay?: Set<string>;
  playoffRounds?: PlayoffRound[];
  conferenceLabels?: Map<string, string>;
  featuredConferences?: Set<string>;
  hasStatsInDetails?: boolean;
  showsScorigami?: boolean;
}

const BIG_BASKETBALL_CONFERENCES = new Map<string, string>([
  ["Big Ten Conference", "Big Ten"],
  ["Southeastern Conference", "SEC"],
  ["Atlantic Coast Conference", "ACC"],
  ["Big 12 Conference", "Big 12"],
  ["Big East Conference", "Big East"],
]);

// Season/week/year selector options are a UI presentation concern layered on
// top of backend metadata; only season-mode leagues have them.
const UI_PRESETS: Record<string, LeaguePreset> = {
  nfl: {
    seasonTypes: new Map<string, string>([
      ["1", "Preseason"],
      ["2", "Regular Season"],
      ["3", "Postseason"],
    ]),
    numberOfWeeks: new Map<string, number>([
      ["1", 4],
      ["2", 18],
      ["3", 5],
    ]),
    yearOptions,
    showsScorigami: true,
  },
  cfb: {
    seasonTypes: new Map<string, string>([
      ["2", "Regular Season"],
      ["3", "Postseason"],
    ]),
    numberOfWeeks: new Map<string, number>([
      // Army-Navy is played in week 16.
      ["2", 16],
      // Every bowl and playoff game, from mid-December to late January.
      ["3", 1],
    ]),
    yearOptions,
    seasonTypesByDay: new Set(["3"]),
    playoffRounds: [
      collegePlayoffRound("First round", "First Round"),
      collegePlayoffRound("Quarterfinals", "Quarterfinal"),
      collegePlayoffRound("Semifinals", "Semifinal"),
      collegePlayoffRound("National championship", "National Championship"),
    ],
    conferenceLabels: new Map<string, string>([
      ["Big Ten Conference", "Big Ten"],
      ["Southeastern Conference", "SEC"],
      ["Atlantic Coast Conference", "ACC"],
      ["Big 12 Conference", "Big 12"],
      ["American Conference", "American"],
      ["Conference USA", "Conference USA"],
      ["Mid-American Conference", "MAC"],
      ["Mountain West Conference", "Mountain West"],
      ["Pac-12 Conference", "Pac-12"],
      ["Sun Belt Conference", "Sun Belt"],
      ["FBS Independents", "Independents"],
    ]),
  },
  cbb: {
    conferenceLabels: BIG_BASKETBALL_CONFERENCES,
    featuredConferences: new Set(BIG_BASKETBALL_CONFERENCES.keys()),
    hasStatsInDetails: true,
  },
};

// Standings columns and grouping differ by league; leagues not listed here
// get the generic layout.
const STANDINGS_LAYOUTS: Record<string, StandingsLayout> = {
  nfl: "nfl",
  nhl: "nhl",
  mlb: "mlb",
  mls: "mls",
};

function ordinal(value: number): string {
  const suffix =
    value % 10 === 1 && value % 100 !== 11
      ? "st"
      : value % 10 === 2 && value % 100 !== 12
        ? "nd"
        : value % 10 === 3 && value % 100 !== 13
          ? "rd"
          : "th";
  return `${value}${suffix}`;
}

// Regulation periods read with their prefix (P1, or 1 for a quarter); the
// periods after them read OT, 2OT, 3OT and so on.
function overtimeLabel(
  period: number,
  regulationPeriods: number,
  prefix: string,
): string {
  if (period <= regulationPeriods) {
    return `${prefix}${period}`;
  }
  const overtime = period - regulationPeriods;
  return overtime === 1 ? "OT" : `${overtime}OT`;
}

// How a scoring play's period and clock read, by stats profile.
const SCORING_PLAY_PERIOD_LABELS: Record<string, PeriodLabel> = {
  // Baseball plays carry the inning as period and no clock.
  baseball: (period) => (period == null ? "" : `${ordinal(period)} Inning`),
  hockey: (period, clock, gamePeriod) => {
    if (period == null) {
      return clock ?? "";
    }
    // Regular-season shootout goals arrive as period 5 with no real clock.
    if (period >= 5 && gamePeriod?.includes("SO")) {
      return "SO";
    }
    return clock
      ? `${overtimeLabel(period, 3, "P")} - ${clock}`
      : overtimeLabel(period, 3, "P");
  },
  basketball: (period, clock) =>
    [period == null ? "" : overtimeLabel(period, 2, "H"), clock]
      .filter(Boolean)
      .join(" - "),
  // Soccer clocks already read as match minutes, like 54'.
  soccer: (period, clock) => clock ?? (period == null ? "" : `Half ${period}`),
  football: (period, clock) => {
    if (period == null) {
      return clock ?? "";
    }
    const label = period <= 4 ? `${period}Q` : overtimeLabel(period, 4, "");
    return clock ? `${label} - ${clock}` : label;
  },
};

function getStatsForProfile(profile?: string): TeamStat[] {
  if (profile === "hockey") {
    return hockeyStatsToDisplay;
  }
  if (profile === "soccer") {
    return soccerStatsToDisplay;
  }
  if (profile === "baseball") {
    return baseballStatsToDisplay;
  }
  if (profile === "basketball") {
    return basketballStatsToDisplay;
  }
  return footballStatsToDisplay;
}

export function getFallbackLeagueMetadata(): LeagueMetadata[] {
  return DEFAULT_LEAGUE_METADATA;
}

export function buildLeagueConfigs(
  metadata?: LeagueMetadata[] | null,
): LeagueRuntimeConfig[] {
  const source =
    metadata && metadata.length > 0 ? metadata : DEFAULT_LEAGUE_METADATA;
  return source.map((league) => {
    const preset: LeaguePreset = UI_PRESETS[league.id] ?? {};
    return {
      id: league.id,
      label: league.label,
      path: league.path as `/${string}`,
      supportsStandings: league.supportsStandings,
      supportsOdds: league.supportsOdds,
      supportsLiveDetails: league.supportsLiveDetails,
      supportsPlayerStats: league.supportsPlayerStats,
      teamOrder: league.teamOrder,
      contextMode: league.contextMode as LeagueContextMode,
      statsProfile: league.statsProfile,
      seasonTypes: preset.seasonTypes ?? new Map<string, string>(),
      numberOfWeeks: preset.numberOfWeeks ?? new Map<string, number>(),
      yearOptions: preset.yearOptions ?? [],
      seasonTypesByDay: preset.seasonTypesByDay ?? new Set<string>(),
      playoffRounds: preset.playoffRounds ?? [],
      conferenceLabels: preset.conferenceLabels,
      featuredConferences: preset.featuredConferences,
      hasStatsInDetails: preset.hasStatsInDetails ?? false,
      showsScorigami: preset.showsScorigami ?? false,
      statsToDisplay: getStatsForProfile(league.statsProfile),
      standingsLayout: STANDINGS_LAYOUTS[league.id] ?? "default",
      showTimeouts: league.statsProfile === "football",
      scoringPlayPeriodLabel:
        SCORING_PLAY_PERIOD_LABELS[league.statsProfile] ??
        SCORING_PLAY_PERIOD_LABELS.football,
    };
  });
}

export function getLeagueConfigById(
  leagueId: string,
  metadata?: LeagueMetadata[] | null,
): LeagueRuntimeConfig | null {
  return (
    buildLeagueConfigs(metadata).find((league) => league.id === leagueId) ??
    null
  );
}

export function parseLeagueId(value?: string | null): LeagueId | null {
  const normalized = value?.toLowerCase().trim();
  if (!normalized || !LEAGUE_ID_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}
