import { Play, PlayByPlay, PlayGroup } from "@/types/api-contract";
import type { SampleGame } from "./games";
import { FOOTBALL, HOCKEY_SKATERS, SamplePlay, Side, scoreOf } from "./plays";
import { samplePlayer, seededRandom, Random } from "./random";

// Fills a sample game in around its scoring plays, so the two lists agree.

const QUARTER_SECONDS = 900;
const other = (side: Side): Side => (side === "home" ? "away" : "home");

function toSeconds(clock = "0:00"): number {
  const [minutes, seconds] = clock.split(":").map(Number);
  return minutes * 60 + seconds;
}

function toClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function toPeriods(
  game: SampleGame,
  groupsByPeriod: Map<number, PlayGroup[]>,
  label: (period: number) => string,
): PlayByPlay {
  return {
    gameId: game.id,
    periods: [...groupsByPeriod].map(([number, groups]) => ({
      number,
      label: label(number),
      groups,
    })),
  };
}

const withOvertime = (regulation: number) => (period: number) =>
  period > regulation ? "OT" : ["1st", "2nd", "3rd", "4th"][period - 1];

const scoreAt = (plays: SamplePlay[]) => {
  const { home, away } = scoreOf(plays);
  return { homeScore: home, awayScore: away };
};

const scoringPlay = (play: SamplePlay): Omit<Play, "id"> => ({
  text: play.text,
  period: play.period,
  clock: play.clock,
  scoringPlay: true,
});

interface Drive {
  side: Side;
  from: number;
  to: number;
  result?: string;
  score?: SamplePlay;
}

function drivesInQuarter(
  scores: SamplePlay[],
  end: number,
  isCut: boolean,
  random: Random,
): Drive[] {
  const drives: Drive[] = [];
  let clock = QUARTER_SECONDS;
  for (const score of scores) {
    const to = toSeconds(score.clock);
    // The other team has the ball first when there's time for it.
    if (clock - to > 240) {
      const from = clock;
      clock = Math.round((clock + to) / 2);
      drives.push({ side: other(score.side), from, to: clock, result: "Punt" });
    }
    const result = score.points > 3 ? "Touchdown" : "Field Goal";
    drives.push({ side: score.side, from: clock, to, result, score });
    clock = to;
  }
  if (clock > end) {
    const side = drives.length
      ? other(drives[drives.length - 1].side)
      : random.pick<Side>(["home", "away"]);
    drives.push({
      side,
      from: clock,
      to: end,
      result: isCut ? undefined : "Punt",
    });
  }
  return drives;
}

function footballPlayByPlay(game: SampleGame, random: Random): PlayByPlay {
  const { teams, moment } = game;
  const lastPeriod =
    moment?.period ?? Math.max(4, ...game.plays.map(({ period }) => period));
  const quarters = new Map<number, PlayGroup[]>();
  for (let period = 1; period <= lastPeriod; period++) {
    const isLast = period === lastPeriod;
    const scores = game.plays.filter((play) => play.period === period);
    // Overtime ends with the score.
    const end =
      isLast && moment
        ? (moment.secondsLeft ?? 0)
        : period > 4
          ? toSeconds(scores.at(-1)?.clock)
          : 0;
    const drives = drivesInQuarter(
      scores,
      end,
      isLast && !!moment?.secondsLeft,
      random,
    );
    quarters.set(
      period,
      drives.map((drive, index) => {
        const team = teams[drive.side];
        const id = `${game.id}-${period}-${index}`;
        const before = game.plays.slice(
          0,
          drive.score
            ? game.plays.indexOf(drive.score)
            : game.plays.filter(
                (play) =>
                  play.period < period ||
                  (play.period === period &&
                    toSeconds(play.clock) >= drive.from),
              ).length,
        );
        const name = (number: number) =>
          samplePlayer(team.id, number).playerShortName;
        const count = Math.max(
          1,
          Math.min(9, Math.round((drive.from - drive.to) / 32)),
        );
        let yardLine = random.int(18, 34);
        const start = `${team.abbreviation} ${yardLine}`;
        let down = 1;
        let toGo = 10;
        let yards = 0;
        const plays: Play[] = Array.from({ length: count }, (_, number) => {
          const gain = random.pick([0, 2, 3, 4, 5, 7, 11]);
          const ball =
            yardLine < 50
              ? `${team.abbreviation} ${yardLine}`
              : `${teams[other(drive.side)].abbreviation} ${100 - yardLine}`;
          const play: Play = {
            id: `${id}-${number}`,
            period,
            clock: toClock(
              Math.round(
                drive.from - ((drive.from - drive.to) * number) / count,
              ),
            ),
            situation: `${["1st", "2nd", "3rd", "4th"][down - 1]} & ${toGo} at ${ball}`,
            text:
              random.next() < 0.5
                ? `${name(random.pick(FOOTBALL.backs))} runs up the middle for ${gain} yards.`
                : `${name(FOOTBALL.quarterback)} passes to ${name(random.pick(FOOTBALL.receivers))} for ${gain} yards.`,
            scoringPlay: false,
            ...scoreAt(before),
          };
          yards += gain;
          yardLine = Math.min(95, yardLine + gain);
          const isFirstDown = gain >= toGo || down === 4;
          down = isFirstDown ? 1 : down + 1;
          toGo = isFirstDown ? 10 : toGo - gain;
          return play;
        });
        if (drive.score) {
          plays.push({
            id: `${id}-score`,
            ...scoringPlay(drive.score),
            ...scoreAt([...before, drive.score]),
          });
        }
        return {
          id,
          teamId: String(team.id),
          teamName: team.abbreviation,
          description: `${count} ${count === 1 ? "play" : "plays"}, ${yards} yards, ${toClock(drive.from - drive.to)}`,
          result: drive.result,
          scored: !!drive.score,
          startPeriod: period,
          startClock: toClock(drive.from),
          startPosition: start,
          plays,
        };
      }),
    );
  }
  return toPeriods(game, quarters, withOvertime(4));
}

function baseballPlayByPlay(game: SampleGame, random: Random): PlayByPlay {
  const { teams, moment } = game;
  const lastInning =
    moment?.period ?? Math.max(9, ...game.plays.map(({ period }) => period));
  const innings = new Map<number, PlayGroup[]>();
  for (let inning = 1; inning <= lastInning; inning++) {
    const halves: Side[] = ["away", "home"];
    innings.set(
      inning,
      halves
        .filter(
          (side) =>
            !(
              moment &&
              inning === lastInning &&
              side === "home" &&
              !moment.bottom
            ),
        )
        .map((side): PlayGroup => {
          const team = teams[side];
          const id = `${game.id}-${inning}-${side}`;
          const scores = game.plays.filter(
            (play) => play.period === inning && play.side === side,
          );
          const before = game.plays.filter(
            (play) =>
              play.period < inning ||
              (play.period === inning &&
                side === "home" &&
                play.side === "away"),
          );
          const outs =
            moment &&
            inning === lastInning &&
            side === (moment.bottom ? "home" : "away")
              ? (moment.outs ?? 0)
              : 3;
          const plays: Play[] = scores.map((play, index) => ({
            id: `${id}-score-${index}`,
            ...scoringPlay(play),
            situation: "No outs",
            ...scoreAt([...before, ...scores.slice(0, index + 1)]),
          }));
          for (let out = 1; out <= outs; out++) {
            const batter = samplePlayer(team.id, random.int(0, 8)).playerName;
            plays.push({
              id: `${id}-${out}`,
              period: inning,
              situation: out === 1 ? "1 out" : `${out} outs`,
              text: `${batter.split(" ")[1]} ${random.pick(["struck out swinging", "grounded out to shortstop", "flied out to center", "popped out to second"])}.`,
              scoringPlay: false,
              ...scoreAt([...before, ...scores]),
            });
          }
          const runs = scores.reduce((total, play) => total + play.points, 0);
          return {
            id,
            teamId: String(team.id),
            teamName: team.abbreviation,
            title: side === "away" ? "Top" : "Bottom",
            description:
              runs === 0 ? "No runs" : runs === 1 ? "1 run" : `${runs} runs`,
            scored: runs > 0,
            startPeriod: inning,
            plays,
          };
        }),
    );
  }
  return toPeriods(game, innings, String);
}

// Hockey and soccer have one list per period, with their clocks counting up.
function wholePeriods(game: SampleGame, random: Random): PlayByPlay {
  const { teams, moment, profile } = game;
  const isSoccer = profile === "soccer";
  const lastPeriod =
    moment?.period ??
    Math.max(isSoccer ? 2 : 3, ...game.plays.map(({ period }) => period));
  const periods = new Map<number, PlayGroup[]>();
  for (let period = 1; period <= lastPeriod; period++) {
    const scores = game.plays.filter((play) => play.period === period);
    const until = isSoccer
      ? 45
      : period === moment?.period
        ? 1200 - (moment.secondsLeft ?? 0)
        : 1200;
    const timeOf = (play: SamplePlay) =>
      isSoccer
        ? parseInt(play.clock ?? "0", 10) - (period - 1) * 45
        : toSeconds(play.clock);
    const fillers = Array.from({ length: period > 3 ? 0 : 9 }, (_, index) => {
      const time = random.int(1, until - 1);
      const side = random.pick<Side>(["home", "away"]);
      const player = samplePlayer(
        teams[side].id,
        random.pick(HOCKEY_SKATERS),
      ).playerName;
      const play: Play = {
        id: `${game.id}-${period}-${index}`,
        teamId: String(teams[side].id),
        text: isSoccer
          ? `${random.pick(["Attempt missed.", "Foul by", "Offside,", "Attempt saved."])} ${player} (${teams[side].name}).`
          : `${player} ${random.pick(["Wrist Shot saved", "hit an opponent", "faceoff won", "giveaway in the neutral zone"])}`,
        period,
        clock: isSoccer ? `${time + (period - 1) * 45}'` : toClock(time),
        scoringPlay: false,
      };
      return { time, play };
    });
    const goals = scores.map((score, index) => ({
      time: timeOf(score),
      play: {
        id: `${game.id}-${period}-score-${index}`,
        teamId: String(teams[score.side].id),
        ...scoringPlay(score),
        ...(isSoccer
          ? {}
          : scoreAt(game.plays.slice(0, game.plays.indexOf(score) + 1))),
      },
    }));
    const plays = [...fillers, ...goals]
      .sort((a, b) => a.time - b.time)
      .map(({ play }) => play);
    periods.set(period, [{ id: `period-${period}`, plays }]);
  }
  return toPeriods(game, periods, (period) =>
    period === 5 ? "SO" : withOvertime(3)(period),
  );
}

// One list per half, with the clock counting down.
function basketballPlayByPlay(game: SampleGame, random: Random): PlayByPlay {
  const { teams, moment } = game;
  const periods = new Map<number, PlayGroup[]>();
  const lastPeriod =
    moment?.period ?? Math.max(2, ...game.plays.map(({ period }) => period));
  for (let period = 1; period <= lastPeriod; period++) {
    const end = period === moment?.period ? (moment.secondsLeft ?? 0) : 0;
    const scores = game.plays
      .filter((play) => play.period === period)
      .map((score, index) => ({
        left: toSeconds(score.clock),
        play: {
          id: `${game.id}-${period}-score-${index}`,
          teamId: String(teams[score.side].id),
          ...scoringPlay(score),
          ...scoreAt(game.plays.slice(0, game.plays.indexOf(score) + 1)),
        },
      }));
    const fillers = Array.from({ length: period > 2 ? 4 : 30 }, (_, index) => {
      const left = random.int(end + 1, period > 2 ? 299 : 1199);
      const team = teams[random.pick<Side>(["home", "away"])];
      const player = samplePlayer(team.id, random.int(0, 8)).playerName;
      const play: Play = {
        id: `${game.id}-${period}-${index}`,
        teamId: String(team.id),
        text: random.pick([
          `${player} misses ${random.int(5, 26)}-foot jumper`,
          `${player} defensive rebound`,
          `Foul on ${player}`,
          `${player} lost ball turnover`,
        ]),
        period,
        clock: toClock(left),
        scoringPlay: false,
      };
      return { left, play };
    });
    periods.set(period, [
      {
        id: `period-${period}`,
        plays: [...scores, ...fillers]
          .sort((a, b) => b.left - a.left)
          .map(({ play }) => play),
      },
    ]);
  }
  return toPeriods(game, periods, withOvertime(2));
}

export function samplePlayByPlay(game: SampleGame): PlayByPlay {
  if (game.state !== "live" && game.state !== "final") {
    return { gameId: game.id, periods: [] };
  }
  const random = seededRandom(`${game.id}:play-by-play`);
  switch (game.profile) {
    case "hockey":
    case "soccer":
      return wholePeriods(game, random);
    case "baseball":
      return baseballPlayByPlay(game, random);
    case "basketball":
      return basketballPlayByPlay(game, random);
    default:
      return footballPlayByPlay(game, random);
  }
}
