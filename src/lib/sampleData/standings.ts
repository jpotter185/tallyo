import { StandingsGroup, StandingsTeam } from "@/types/api-contract";
import { LeagueId } from "@/lib/leagues/leagueConfig";
import { seededRandom } from "./random";
import { SampleTeam, recordText, sampleTeams } from "./teams";

const IN = "Clinched Playoff Berth";
const DIVISION = "Clinched Division";
const WILD_CARD = "Clinched Wild Card";
const BEST_RECORD = "Clinched Best League Record";
const OUT = "Eliminated from Playoff Contention";

// ESPN's words for the teams whose season is decided, by abbreviation. Baseball
// is over, so it has every team. Soccer and college have none, as at ESPN.
const PLAYOFF_STATUS_TEXTS: Record<string, Record<string, string>> = {
  nfl: {
    BUF: DIVISION,
    JAX: DIVISION,
    SF: DIVISION,
    DEN: IN,
    CHI: IN,
    DET: IN,
    DAL: OUT,
  },
  nhl: { CAR: IN, NJ: IN, MIN: IN, EDM: IN, CHI: OUT, VAN: OUT },
  mlb: {
    NYY: WILD_CARD,
    BOS: WILD_CARD,
    TB: BEST_RECORD,
    CLE: DIVISION,
    DET: OUT,
    CHW: WILD_CARD,
    HOU: DIVISION,
    SEA: OUT,
    TEX: OUT,
    PHI: WILD_CARD,
    ATL: DIVISION,
    NYM: OUT,
    MIL: BEST_RECORD,
    CHC: WILD_CARD,
    CIN: OUT,
    LAD: DIVISION,
    SD: WILD_CARD,
    SF: OUT,
  },
};

function playoffStatusOf(
  league: LeagueId,
  team: SampleTeam,
): Pick<StandingsTeam, "playoffStatus" | "playoffStatusText"> {
  const text = PLAYOFF_STATUS_TEXTS[league]?.[team.abbreviation];
  return text
    ? {
        playoffStatus: text === OUT ? "ELIMINATED" : "CLINCHED",
        playoffStatusText: text,
      }
    : {};
}

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

const winPercent = ({ wins, losses, ties }: SampleTeam) =>
  (wins + (ties ?? 0) / 2) / (wins + losses + (ties ?? 0));

const percentText = (value: number) => value.toFixed(3).replace(/^0/, "");

// Splits a record into home and road halves that add back up to it.
function splitRecord(team: SampleTeam): { home: string; road: string } {
  const homeWins = Math.ceil(team.wins * 0.55);
  const homeLosses = Math.floor(team.losses * 0.45);
  return {
    home: `${homeWins}-${homeLosses}`,
    road: `${team.wins - homeWins}-${team.losses - homeLosses}`,
  };
}

function pointsOf(league: LeagueId, team: SampleTeam): number {
  return league === "mls"
    ? team.wins * 3 + (team.ties ?? 0)
    : team.wins * 2 + (team.ties ?? 0);
}

function statsFor(
  league: LeagueId,
  team: SampleTeam,
  divisionLeader: SampleTeam,
): { [key: string]: string } {
  const random = seededRandom(`${league}:${team.id}:standings`);
  const { home, road } = splitRecord(team);
  const differential = signed(team.pointsFor - team.pointsAgainst);
  const record = recordText(team);
  const games = team.wins + team.losses + (team.ties ?? 0);
  const common = {
    wins: String(team.wins),
    losses: String(team.losses),
    pointsfor: String(team.pointsFor),
    pointsagainst: String(team.pointsAgainst),
    streak: `${random.pick(["W", "L"])}${random.int(1, 5)}`,
    home,
    road,
    total: record,
  };
  const lastTenWins = random.int(3, 8);

  switch (league) {
    case "nhl": {
      const points = pointsOf(league, team);
      return {
        ...common,
        otlosses: String(team.ties ?? 0),
        gamesplayed: String(games),
        points: String(points),
        pointdifferential: differential,
        pointsdiff: differential,
        total: `${record}, ${points} PTS`,
        lasttengames: `${lastTenWins}-${10 - lastTenWins}-0, 0 PTS`,
      };
    }
    case "mls":
      return {
        ...common,
        ties: String(team.ties ?? 0),
        gamesplayed: String(games),
        points: String(pointsOf(league, team)),
        pointdifferential: differential,
      };
    case "mlb": {
      const behind =
        (divisionLeader.wins -
          team.wins +
          (team.losses - divisionLeader.losses)) /
        2;
      return {
        ...common,
        gamesplayed: String(games),
        winpercent: percentText(winPercent(team)),
        pointdifferential: differential,
        gamesbehind: behind === 0 ? "-" : String(behind),
        lasttengames: `${lastTenWins}-${10 - lastTenWins}`,
      };
    }
    default: {
      // Conference games are most of the schedule; division games are fewer.
      const conferenceWins = Math.round(team.wins * 0.7);
      const conferenceLosses = Math.round(team.losses * 0.7);
      return {
        ...common,
        ties: String(team.ties ?? 0),
        winpercent: percentText(winPercent(team)),
        vsconf: `${conferenceWins}-${conferenceLosses}`,
        vsdiv: `${Math.round(team.wins * 0.25)}-${Math.round(team.losses * 0.25)}`,
        differential,
      };
    }
  }
}

function groupBy(
  teams: SampleTeam[],
  key: (team: SampleTeam) => string,
): Map<string, SampleTeam[]> {
  const groups = new Map<string, SampleTeam[]>();
  for (const team of teams) {
    groups.set(key(team), [...(groups.get(key(team)) ?? []), team]);
  }
  return groups;
}

export function sampleStandings(league: LeagueId): StandingsGroup[] {
  const usesPoints = league === "nhl" || league === "mls";
  const ranked = [...sampleTeams(league)].sort((a, b) =>
    usesPoints
      ? pointsOf(league, b) - pointsOf(league, a)
      : winPercent(b) - winPercent(a),
  );
  const divisions = groupBy(ranked, ({ division }) => division);

  return Array.from(groupBy(ranked, ({ conference }) => conference))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([groupName, teams]) => ({
      groupName,
      teams: teams.map((team, index): StandingsTeam => {
        const leader = divisions.get(team.division)?.[0] ?? team;
        return {
          id: String(team.id),
          name: team.name,
          abbreviation: team.abbreviation,
          logo: team.logo,
          location: team.location,
          seed: String(index + 1),
          conference: team.conference,
          division: team.division,
          record: recordText(team),
          differential: signed(team.pointsFor - team.pointsAgainst),
          ...playoffStatusOf(league, team),
          stats: statsFor(league, team, leader),
        };
      }),
    }));
}
