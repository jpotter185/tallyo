import { samplePlayer, seededRandom, Random } from "./random";
import { SampleTeam } from "./teams";

export type Side = "home" | "away";

export interface SamplePlay {
  side: Side;
  period: number;
  clock?: string;
  type: string;
  text: string;
  points: number;
  /** Roster numbers (see samplePlayer), scorer first. */
  players: number[];
}

/** How far a live game has got; plays after this point haven't happened. */
export interface LivePoint {
  period: number;
  /** Football, hockey and basketball: seconds left in the period. */
  secondsLeft?: number;
  /** Baseball: whether the home team is batting. */
  bottom?: boolean;
}

export interface Matchup {
  home: SampleTeam;
  away: SampleTeam;
}

// Roster numbers by position, shared with the box scores.
export const FOOTBALL = {
  quarterback: 0,
  backs: [1, 2],
  receivers: [3, 4, 5, 6],
  kicker: 7,
  defenders: [8, 9, 10, 11, 12],
};
export const HOCKEY_SKATERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const SOCCER_ATTACKERS = [0, 1, 2, 3, 4, 5];
export const BASKETBALL_STARTERS = [0, 1, 2, 3, 4];
export const BASKETBALL_BENCH = [5, 6, 7, 8];
export const BATTERS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const SIDES: Side[] = ["away", "home"];

function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function sum(plays: SamplePlay[], side: Side): number {
  return plays
    .filter((play) => play.side === side)
    .reduce((total, play) => total + play.points, 0);
}

export function scoreOf(plays: SamplePlay[]): { home: number; away: number } {
  return { home: sum(plays, "home"), away: sum(plays, "away") };
}

function footballPlay(
  random: Random,
  team: SampleTeam,
  side: Side,
  period: number,
  secondsLeft: number,
  touchdown: boolean,
): SamplePlay {
  const name = (number: number) => samplePlayer(team.id, number).playerName;
  const base = { side, period, clock: clockText(secondsLeft) };
  if (!touchdown) {
    return {
      ...base,
      type: "FG",
      text: `${name(FOOTBALL.kicker)} ${random.int(21, 54)} Yd Field Goal`,
      points: 3,
      players: [FOOTBALL.kicker],
    };
  }
  const kick = `(${name(FOOTBALL.kicker)} Kick)`;
  const passing = random.next() < 0.6;
  const scorer = random.pick(passing ? FOOTBALL.receivers : FOOTBALL.backs);
  return {
    ...base,
    type: "TD",
    text: passing
      ? `${name(scorer)} ${random.int(3, 48)} Yd pass from ${name(FOOTBALL.quarterback)} ${kick}`
      : `${name(scorer)} ${random.int(1, 22)} Yd Run ${kick}`,
    points: 7,
    players: passing ? [scorer, FOOTBALL.quarterback] : [scorer],
  };
}

function footballPlays(
  random: Random,
  teams: Matchup,
  live?: LivePoint,
): SamplePlay[] {
  const drives: { secondsLeft: number; play: SamplePlay }[] = [];
  for (let period = 1; period <= 4; period++) {
    const quarter = SIDES.flatMap((side) => {
      const secondsLeft = random.int(20, 880);
      const scored = random.next() < 0.62;
      const play = footballPlay(
        random,
        teams[side],
        side,
        period,
        secondsLeft,
        random.next() < 0.6,
      );
      return scored ? [{ secondsLeft, play }] : [];
    });
    drives.push(...quarter.sort((a, b) => b.secondsLeft - a.secondsLeft));
  }
  if (live) {
    return drives
      .filter(
        ({ play, secondsLeft }) =>
          play.period < live.period ||
          (play.period === live.period &&
            secondsLeft > (live.secondsLeft ?? 0)),
      )
      .map(({ play }) => play);
  }
  const plays = drives.map(({ play }) => play);
  const { home, away } = scoreOf(plays);
  if (home === away) {
    const side = random.pick(SIDES);
    plays.push(
      footballPlay(random, teams[side], side, 5, random.int(60, 500), false),
    );
  }
  return plays;
}

function hockeyPlays(
  random: Random,
  teams: Matchup,
  live?: LivePoint,
): SamplePlay[] {
  const goal = (side: Side, period: number, clock: string): SamplePlay => {
    const first = random.int(0, HOCKEY_SKATERS.length - 1);
    const players = [first, first + 3, first + 7].map(
      (number) => number % HOCKEY_SKATERS.length,
    );
    const [scorer, assist, secondAssist] = players.map(
      (number) => samplePlayer(teams[side].id, number).playerName,
    );
    const shot = random.pick(["Wrist Shot", "Snap Shot", "Slap Shot"]);
    return {
      side,
      period,
      clock,
      type: "goal",
      text: `${scorer} Goal (${random.int(1, 24)}) ${shot}, assists: ${assist} (${random.int(1, 30)}), ${secondAssist} (${random.int(1, 30)})`,
      points: 1,
      players,
    };
  };

  const plays: SamplePlay[] = [];
  for (let period = 1; period <= 3; period++) {
    const goals = SIDES.flatMap((side) =>
      Array.from({ length: random.pick([0, 0, 1, 1, 2]) }, () => {
        // Hockey plays count up from the start of the period.
        const elapsed = random.int(15, 1190);
        return { elapsed, play: goal(side, period, clockText(elapsed)) };
      }),
    );
    plays.push(
      ...goals
        .filter(
          ({ elapsed }) =>
            !live ||
            period < live.period ||
            (period === live.period &&
              elapsed < 1200 - (live.secondsLeft ?? 0)),
        )
        .sort((a, b) => a.elapsed - b.elapsed)
        .map(({ play }) => play),
    );
  }
  const { home, away } = scoreOf(plays);
  if (!live && home === away) {
    const shootout = random.next() < 0.4;
    plays.push(
      shootout
        ? { ...goal(random.pick(SIDES), 5, "0:00"), players: [] }
        : goal(random.pick(SIDES), 4, clockText(random.int(10, 290))),
    );
  }
  return plays;
}

function soccerPlays(random: Random, teams: Matchup): SamplePlay[] {
  const goals = [1, 2].flatMap((half) =>
    SIDES.flatMap((side) =>
      Array.from({ length: random.pick([0, 0, 1, 1, 2]) }, () => ({
        side,
        half,
        minute: random.int(half === 1 ? 3 : 47, half === 1 ? 44 : 89),
        scorer: random.pick(SOCCER_ATTACKERS),
        foot: random.pick(["left footed", "right footed"]),
      })),
    ),
  );
  const score = { home: 0, away: 0 };
  return goals
    .sort((a, b) => a.minute - b.minute)
    .map(({ side, half, minute, scorer, foot }) => {
      score[side] += 1;
      const player = samplePlayer(teams[side].id, scorer).playerName;
      return {
        side,
        period: half,
        clock: `${minute}'`,
        type: "Goal",
        text: `Goal! ${teams.home.name} ${score.home}, ${teams.away.name} ${score.away}. ${player} (${teams[side].name}) ${foot} shot from the centre of the box.`,
        points: 1,
        players: [scorer],
      };
    });
}

function baseballPlays(
  random: Random,
  teams: Matchup,
  live?: LivePoint,
): SamplePlay[] {
  const hit = (side: Side, period: number, runs: number): SamplePlay => {
    const batter = random.int(0, BATTERS.length - 1);
    const runners = Array.from(
      { length: runs },
      (_, i) => (batter + BATTERS.length - 1 - i) % BATTERS.length,
    );
    const name = (number: number) =>
      samplePlayer(teams[side].id, number).playerName.split(" ")[1];
    const field = random.pick(["left", "center", "right"]);
    const homer = random.next() < 0.35;
    return {
      side,
      period,
      type: "Play Result",
      text: homer
        ? `${name(batter)} homered to ${field} (${random.int(360, 440)} feet).`
        : `${name(batter)} ${runs > 1 ? "doubled" : "singled"} to ${field}, ${runners.map(name).join(" and ")} scored.`,
      points: homer ? 1 : runs,
      players: homer ? [batter, batter] : [batter, ...runners],
    };
  };

  const plays: SamplePlay[] = [];
  const lastInning = live?.period ?? 9;
  for (let inning = 1; inning <= lastInning; inning++) {
    for (const side of SIDES) {
      if (live && inning === lastInning && side === "home" && !live.bottom) {
        continue;
      }
      const runs = random.pick([0, 0, 0, 0, 0, 1, 1, 2]);
      const { home, away } = scoreOf(plays);
      // The home team doesn't bat in the ninth when it's already ahead.
      if (runs > 0 && !(inning === 9 && side === "home" && home > away)) {
        plays.push(hit(side, inning, runs));
      }
    }
  }
  const { home, away } = scoreOf(plays);
  if (!live && home === away) {
    plays.push(hit(random.pick(SIDES), 10, 1));
  }
  return plays;
}

function basketballPlays(
  random: Random,
  teams: Matchup,
  live?: LivePoint,
): SamplePlay[] {
  const basket = (side: Side, period: number, clock: string): SamplePlay => {
    const name = (number: number) =>
      samplePlayer(teams[side].id, number).playerName;
    // Starters play about three quarters of the game.
    const scorer = random.pick([
      ...BASKETBALL_STARTERS,
      ...BASKETBALL_STARTERS,
      ...BASKETBALL_STARTERS,
      ...BASKETBALL_BENCH,
    ]);
    const passer = (scorer + random.int(1, 4)) % BASKETBALL_STARTERS.length;
    const kind = random.next();
    if (kind < 0.2) {
      return {
        side,
        period,
        clock,
        type: "MadeFreeThrow",
        text: `${name(scorer)} makes regular free throw 1 of 1`,
        points: 1,
        players: [scorer],
      };
    }
    const points = kind < 0.5 ? 3 : 2;
    const isAssisted = passer !== scorer && random.next() < 0.55;
    const shot =
      points === 3
        ? `${random.int(22, 27)}-foot three point jumper`
        : random.pick(["layup", "dunk", `${random.int(6, 18)}-foot jumper`]);
    return {
      side,
      period,
      clock,
      type: "JumpShot",
      text: `${name(scorer)} makes ${shot}${isAssisted ? ` (${name(passer)} assists)` : ""}`,
      points,
      players: isAssisted ? [scorer, passer] : [scorer],
    };
  };

  const plays: SamplePlay[] = [];
  const addPeriod = (period: number, seconds: number, end: number) => {
    let side = random.pick(SIDES);
    for (
      let left = seconds - random.int(12, 30);
      left > end;
      left -= random.int(12, 30)
    ) {
      if (random.next() < 0.58) {
        plays.push(basket(side, period, clockText(left)));
      }
      side = side === "home" ? "away" : "home";
    }
  };
  const halves = live?.period ?? 2;
  for (let half = 1; half <= halves; half++) {
    addPeriod(half, 1200, half === live?.period ? (live.secondsLeft ?? 0) : 0);
  }
  if (!live) {
    let { home, away } = scoreOf(plays);
    if (home === away) {
      addPeriod(3, 300, 10);
      ({ home, away } = scoreOf(plays));
    }
    if (home === away) {
      plays.push(basket(random.pick(SIDES), 3, clockText(random.int(1, 9))));
    }
  }
  return plays;
}

export function samplePlays(
  profile: string,
  seed: string,
  teams: Matchup,
  live?: LivePoint,
): SamplePlay[] {
  const random = seededRandom(`${seed}:plays`);
  switch (profile) {
    case "hockey":
      return hockeyPlays(random, teams, live);
    case "baseball":
      return baseballPlays(random, teams, live);
    case "soccer":
      return soccerPlays(random, teams);
    case "basketball":
      return basketballPlays(random, teams, live);
    default:
      return footballPlays(random, teams, live);
  }
}
