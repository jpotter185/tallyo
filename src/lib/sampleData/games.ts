import { Game, LiveOdds, Team } from "@/types/api-contract";
import { LeagueId, getLeagueConfigById } from "@/lib/leagues/leagueConfig";
import { LivePoint, Matchup, SamplePlay, samplePlays, scoreOf } from "./plays";
import { seededRandom } from "./random";
import { SampleTeam, recordText, sampleTeams } from "./teams";
import { teamStats } from "./boxScores";

// "undecided" is a game still to come whose teams aren't known yet.
export type SampleState =
  "upcoming" | "live" | "final" | "postponed" | "undecided";

/**
 * Everything that identifies a sample game. It's packed into the game's id, so
 * the details route can rebuild the same game from the id alone.
 */
export interface SampleGameKey {
  league: LeagueId;
  state: SampleState;
  /** 0 for today's (or this week's) games, otherwise a number for the day or week. */
  day: number;
  slot: number;
}

const LEAGUES: LeagueId[] = ["nfl", "cfb", "nhl", "mls", "mlb", "cbb"];
const STATES: SampleState[] = [
  "upcoming",
  "live",
  "final",
  "postponed",
  "undecided",
];
const ID_PATTERN = /^9([0-5])([0-4])(\d{5})(\d{2})$/;

// Today's games cover every state a card can be in. Leagues with fewer sample
// teams stop partway down the list.
export const TODAY_STATES: Exclude<SampleState, "undecided">[] = [
  "final",
  "final",
  "live",
  "live",
  "live",
  "upcoming",
  "upcoming",
  "upcoming",
  "postponed",
];

interface LiveMoment extends LivePoint {
  status: string;
  shortPeriod: string;
  balls?: number;
  strikes?: number;
  outs?: number;
}

// One moment for each live game of the day.
const LIVE_MOMENTS: Record<string, LiveMoment[]> = {
  football: [
    {
      period: 3,
      secondsLeft: 522,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "8:42 - 3rd",
    },
    {
      period: 2,
      secondsLeft: 0,
      status: "STATUS_HALFTIME",
      shortPeriod: "Halftime",
    },
    {
      period: 4,
      secondsLeft: 113,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "1:53 - 4th",
    },
  ],
  hockey: [
    {
      period: 2,
      secondsLeft: 680,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "11:20 - 2nd",
    },
    {
      period: 1,
      secondsLeft: 0,
      status: "STATUS_END_PERIOD",
      shortPeriod: "End of 1st",
    },
    {
      period: 3,
      secondsLeft: 125,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "2:05 - 3rd",
    },
  ],
  basketball: [
    {
      period: 2,
      secondsLeft: 522,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "8:42 - 2nd",
    },
    {
      period: 1,
      secondsLeft: 0,
      status: "STATUS_HALFTIME",
      shortPeriod: "Halftime",
    },
    {
      period: 2,
      secondsLeft: 41,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "0:41 - 2nd",
    },
  ],
  baseball: [
    {
      period: 5,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "Top 5th",
      balls: 2,
      strikes: 1,
      outs: 1,
    },
    {
      period: 7,
      bottom: true,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "Bot 7th",
      balls: 3,
      strikes: 2,
      outs: 2,
    },
    {
      period: 3,
      status: "STATUS_IN_PROGRESS",
      shortPeriod: "Top 3rd",
      balls: 0,
      strikes: 0,
      outs: 0,
    },
  ],
};

const CHANNELS = ["ESPN", "FOX", "NBC", "CBS", "ABC", "TNT"];
const VENUE_NAMES: Record<string, string> = {
  football: "Stadium",
  hockey: "Arena",
  baseball: "Ballpark",
  basketball: "Arena",
  soccer: "Stadium",
};

export function encodeGameId({
  league,
  state,
  day,
  slot,
}: SampleGameKey): string {
  return [
    9,
    LEAGUES.indexOf(league),
    STATES.indexOf(state),
    String(day).padStart(5, "0"),
    String(slot).padStart(2, "0"),
  ].join("");
}

export function decodeGameId(id: string): SampleGameKey | null {
  const match = ID_PATTERN.exec(id);
  if (!match) {
    return null;
  }
  const key = {
    league: LEAGUES[Number(match[1])],
    state: STATES[Number(match[2])],
    day: Number(match[3]),
    slot: Number(match[4]),
  };
  // Soccer has no live moments, since its sample league is between seasons.
  const exists =
    key.slot < gamesPerDay(key.league) &&
    (key.state !== "live" || profileOf(key.league) in LIVE_MOMENTS);
  return exists ? key : null;
}

function profileOf(league: LeagueId): string {
  return getLeagueConfigById(league)?.statsProfile ?? "football";
}

/** Whether the backend has a game's stats only in its details. */
export const hasDetailsOnDemand = ({ profile }: SampleGame): boolean =>
  profile === "basketball";

/** Enough games for every sample team to play once. */
export function gamesPerDay(league: LeagueId): number {
  return Math.floor(sampleTeams(league).length / 2);
}

// Round robin: the first team stays put and the rest rotate a place each day,
// so nobody plays twice in a day and opponents change from day to day.
function matchupFor({ league, day, slot }: SampleGameKey): Matchup {
  const [first, ...rest] = sampleTeams(league);
  const shift = day % rest.length;
  const order = [first, ...rest.slice(shift), ...rest.slice(0, shift)];
  const teams = [order[slot], order[order.length - 1 - slot]];
  const [home, away] = (day + slot) % 2 === 0 ? teams : teams.reverse();
  return { home, away };
}

export interface SampleGame extends SampleGameKey {
  id: string;
  profile: string;
  teams: Matchup;
  plays: SamplePlay[];
  moment?: LiveMoment;
}

export function sampleGame(key: SampleGameKey): SampleGame {
  const id = encodeGameId(key);
  const profile = profileOf(key.league);
  const teams = matchupFor(key);
  const moments = LIVE_MOMENTS[profile];
  const moment =
    key.state === "live" ? moments[key.slot % moments.length] : undefined;
  const hasStarted = key.state === "live" || key.state === "final";
  return {
    ...key,
    id,
    profile,
    teams,
    moment,
    plays: hasStarted ? samplePlays(profile, id, teams, moment) : [],
  };
}

function toTeam(
  league: LeagueId,
  team: SampleTeam,
  score: string,
  ranking?: string,
): Team {
  return {
    teamKey: { teamId: team.id, league },
    name: team.name,
    abbreviation: team.abbreviation,
    logo: team.logo,
    primaryColor: team.primaryColor,
    alternateColor: team.alternateColor,
    location: team.location,
    record: recordText(team),
    ranking,
    score,
  };
}

// How many of a league's best sample teams get a ranking, so ranked and unranked
// cards both show.
const RANKED_TEAMS: Record<LeagueId, number> = { cfb: 12, cbb: 6 };

function collegeRanking(
  league: LeagueId,
  team: SampleTeam,
): string | undefined {
  const ranked = [...sampleTeams(league)].sort(
    (a, b) => a.losses - b.losses || b.wins - a.wins,
  );
  const index = ranked.findIndex(({ id }) => id === team.id);
  return index < (RANKED_TEAMS[league] ?? 0) ? String(index + 1) : undefined;
}

// What the backend has for a playoff game before its teams have qualified.
function undecidedTeam(league: LeagueId): Team {
  return {
    teamKey: { teamId: -1, league },
    name: "TBD",
    abbreviation: "TBD",
    logo: "",
    location: "TBD",
    score: "0",
  };
}

function finalPeriodText({ profile, plays }: SampleGame): string {
  const lastPeriod = plays[plays.length - 1]?.period ?? 0;
  if (profile === "soccer") {
    return "FT";
  }
  if (profile === "baseball") {
    return lastPeriod > 9 ? `Final/${lastPeriod}` : "Final";
  }
  if (profile === "hockey") {
    return lastPeriod === 5
      ? "Final/SO"
      : lastPeriod === 4
        ? "Final/OT"
        : "Final";
  }
  return lastPeriod > (profile === "basketball" ? 2 : 4) ? "Final/OT" : "Final";
}

function statusOf(game: SampleGame): { status: string; shortPeriod: string } {
  switch (game.state) {
    case "live":
      return {
        status: game.moment?.status ?? "STATUS_IN_PROGRESS",
        shortPeriod: game.moment?.shortPeriod ?? "",
      };
    case "final":
      return {
        status: game.profile === "soccer" ? "STATUS_FULL_TIME" : "STATUS_FINAL",
        shortPeriod: finalPeriodText(game),
      };
    case "postponed":
      return { status: "STATUS_POSTPONED", shortPeriod: "Postponed" };
    default:
      return { status: "STATUS_SCHEDULED", shortPeriod: "Scheduled" };
  }
}

const CHANCE_PER_POINT: Record<string, number> = {
  football: 0.04,
  basketball: 0.04,
};

function homeChanceOf({ plays, profile }: SampleGame): number {
  const { home, away } = scoreOf(plays);
  return Math.min(
    0.97,
    Math.max(0.03, 0.5 + (home - away) * (CHANCE_PER_POINT[profile] ?? 0.2)),
  );
}

/** Each team's chance to win a live game, as the backend words it. */
export function winChances(
  game: SampleGame,
): Pick<Game, "homeWinPercentage" | "awayWinPercentage"> {
  const homeChance = homeChanceOf(game);
  return {
    homeWinPercentage: homeChance.toFixed(3),
    awayWinPercentage: (1 - homeChance).toFixed(3),
  };
}

function liveDetails(game: SampleGame): Partial<Game> {
  const { moment, teams, plays, profile } = game;
  if (!moment) {
    return {};
  }
  const random = seededRandom(`${game.id}:live`);
  const details: Partial<Game> = {
    lastPlay: plays[plays.length - 1]?.text,
    ...(hasDetailsOnDemand(game) ? {} : winChances(game)),
    balls: moment.balls,
    strikes: moment.strikes,
    outs: moment.outs,
  };
  if (profile !== "football" || moment.status === "STATUS_HALFTIME") {
    return details;
  }
  const offense = random.pick([teams.home, teams.away]);
  const down = random.pick(["1st & 10", "2nd & 7", "3rd & 4"]);
  const ballLocation = `${offense.abbreviation} ${random.int(12, 49)}`;
  return {
    ...details,
    possessionTeamId: String(offense.id),
    down,
    ballLocation,
    currentDownAndDistance: `${down} at ${ballLocation}`,
    homeTimeouts: random.int(1, 3),
    awayTimeouts: random.int(0, 3),
    lastPlaySituation: `${random.pick(["2nd & 3", "3rd & 1", "4th & 2"])} at ${ballLocation}`,
  };
}

const isPointSport = (profile: string) =>
  profile === "football" || profile === "basketball";

function spreadText({ id, profile, teams }: SampleGame): string {
  const random = seededRandom(`${id}:odds`);
  const favorite = random.pick([teams.home, teams.away]).abbreviation;
  return isPointSport(profile)
    ? `${favorite} -${random.int(1, 9)}.5`
    : `${favorite} -${random.int(11, 24) * 10}`;
}

// American odds: what 100 wins on an underdog, or what it takes to win 100.
function moneyLine(chance: number): number {
  const line =
    chance > 0.5
      ? (-100 * chance) / (1 - chance)
      : (100 * (1 - chance)) / chance;
  return Math.round(line / 5) * 5;
}

const withSign = (line: number) => (line > 0 ? `+${line}` : String(line));

// Off at some moments, as on the real site.
function liveOdds(game: SampleGame): LiveOdds {
  if (game.moment?.status === "STATUS_END_PERIOD") {
    return {
      homeSpread: "OFF",
      awaySpread: "OFF",
      homeMoneyLine: "OFF",
      awayMoneyLine: "OFF",
      overUnder: "OFF",
    };
  }
  const { home, away } = scoreOf(game.plays);
  const homeChance = homeChanceOf(game);
  const homeSpread = (home >= away ? -1 : 1) * (Math.abs(home - away) + 0.5);
  return {
    homeSpread: withSign(homeSpread),
    awaySpread: withSign(-homeSpread),
    homeMoneyLine: withSign(moneyLine(homeChance)),
    awayMoneyLine: withSign(moneyLine(1 - homeChance)),
    drawMoneyLine: game.profile === "soccer" ? "+240" : undefined,
    overUnder: String(home + away + (isPointSport(game.profile) ? 20.5 : 2.5)),
  };
}

const ESPN_PATHS: Record<LeagueId, string> = {
  cfb: "college-football",
  cbb: "mens-college-basketball",
  mls: "soccer",
};

const toIsoTime = (time: Date) => time.toISOString().replace(/\.\d+Z$/, "Z");

function undecidedGame(
  { id, league, slot }: SampleGame,
  start: Date,
  headline?: string,
): Game {
  return {
    id,
    league: league as Game["league"],
    homeTeam: undecidedTeam(league),
    awayTeam: undecidedTeam(league),
    stadiumName: "Championship Stadium",
    isoDate: toIsoTime(start),
    homeScore: "0",
    awayScore: "0",
    channel: CHANNELS[slot % CHANNELS.length],
    headline,
    gameStatus: "STATUS_SCHEDULED",
    finalGame: false,
  };
}

export function toGame(game: SampleGame, start: Date, headline?: string): Game {
  if (game.state === "undecided") {
    return undecidedGame(game, start, headline);
  }
  const { league, teams, state } = game;
  const { status, shortPeriod } = statusOf(game);
  const { home, away } = scoreOf(game.plays);
  const isFinal = state === "final";
  const winner =
    !isFinal || home === away
      ? undefined
      : String(home > away ? teams.home.id : teams.away.id);
  const started = state === "live" || isFinal;

  return {
    id: game.id,
    league: league as Game["league"],
    homeTeam: toTeam(
      league,
      teams.home,
      String(home),
      collegeRanking(league, teams.home),
    ),
    awayTeam: toTeam(
      league,
      teams.away,
      String(away),
      collegeRanking(league, teams.away),
    ),
    stadiumName: `${teams.home.location} ${VENUE_NAMES[game.profile]}`,
    location: teams.home.location,
    isoDate: toIsoTime(start),
    homeScore: String(home),
    awayScore: String(away),
    period: shortPeriod,
    shortPeriod,
    channel: CHANNELS[game.slot % CHANNELS.length],
    espnLink: `https://www.espn.com/${ESPN_PATHS[league] ?? league}/`,
    winner,
    headline,
    gameOdd: isFinal
      ? undefined
      : {
          spreadText: spreadText(game),
          live: state === "live" ? liveOdds(game) : undefined,
        },
    gameStatus: status,
    stats: started && !hasDetailsOnDemand(game) ? teamStats(game) : undefined,
    finalGame: isFinal,
    homeRecordAtTimeOfGame: recordText(teams.home),
    awayRecordAtTimeOfGame: recordText(teams.away),
    ...liveDetails(game),
  };
}
