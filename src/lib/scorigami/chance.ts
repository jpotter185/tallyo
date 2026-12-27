// The chance that a live NFL game ends on a final score the league has never
// had. It plays the rest of the game out over every score at once: in each half
// minute, either team can add a field goal, a touchdown with its try, or a
// safety, at the rate teams have scored at that point of a game with that lead.
//
// Fixed rates all game, as the well-known scorigami trackers use, miss how teams
// play for the lead late on. Tested on the 2019 to 2026 seasons with rates from
// the seasons before each, they gave a new score 5.3% at kickoff and this gave
// 3.6%, where 2.6% of games ended on one.
import {
  FIELD_GOALS,
  LATE_TRIES,
  LEAD_STARTS,
  SAFETIES,
  TIME_STARTS,
  TOUCHDOWNS,
  TRIES,
} from "./scoringRates.generated";

const QUARTER = 15 * 60;
const REGULATION = 4 * QUARTER;
const STEP = 30;
// The most points one team can add from here. The chance of more is tiny.
const MAX_ADDED = 63;
const SIZE = MAX_ADDED + 1;

/** Where a live game is. In overtime, the time left is the period's own. */
export interface GameClock {
  isOvertime: boolean;
  secondsLeft: number;
}

export interface LiveScore extends GameClock {
  away: number;
  home: number;
  /** A playoff game can't end level, and has longer overtimes. */
  isPlayoff: boolean;
}

/** Whether a final score has never happened, whichever team has which points. */
export type IsNewScore = (one: number, other: number) => boolean;

export function scoreKey(one: number, other: number): string {
  return `${Math.max(one, other)}-${Math.min(one, other)}`;
}

/**
 * Reads ESPN's short clock: "8:42 - 3rd", "Halftime", "End of 1st" or
 * "4:10 - OT". Null for anything else, like a delay, which has no time in it.
 */
export function parseGameClock(text?: string): GameClock | null {
  if (text === "Halftime") {
    return { isOvertime: false, secondsLeft: 2 * QUARTER };
  }
  const match =
    /^(?:(\d+):(\d\d) - |End of )(?:([1-4])(?:st|nd|rd|th)|\d*OT)$/.exec(
      text ?? "",
    );
  if (!match) {
    return null;
  }
  const [, minutes, seconds, quarter] = match;
  const inPeriod = Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
  return {
    isOvertime: !quarter,
    secondsLeft: quarter
      ? (4 - Number(quarter)) * QUARTER + inPeriod
      : inPeriod,
  };
}

// How the 33 overtimes went under the rule that both teams get the ball (the
// playoffs since 2022 and every game since 2025), as points for each team and
// how many games.
const OVERTIMES = [
  [3, 0, 16],
  [7, 0, 4],
  [7, 6, 4],
  [6, 0, 3],
  [6, 3, 2],
  [8, 7, 1],
  [3, 3, 1],
];
const SCORELESS_OVERTIMES = 2;
// What the other team added after a first overtime score of 3, or of more.
const ANSWERS_TO_FIELD_GOAL = [
  [0, 3],
  [3, 2],
  [6, 1],
];
const ANSWERS_TO_TOUCHDOWN = [
  [0, 4],
  [6, 4],
  [8, 1],
];

const total = (rows: number[][]) =>
  rows.reduce((sum, row) => sum + row[row.length - 1], 0);

// The chance from a level score with part of an overtime left. The less there
// is, the likelier the score stands, except in the playoffs.
function levelOvertimeChance(
  score: number,
  shareLeft: number,
  isPlayoff: boolean,
  isNew: IsNewScore,
): number {
  const outcomes = isPlayoff
    ? OVERTIMES.filter(([one, other]) => one !== other)
    : OVERTIMES;
  const scored =
    outcomes.reduce(
      (sum, [one, other, games]) =>
        sum + (isNew(score + one, score + other) ? games : 0),
      0,
    ) / total(outcomes);
  if (isPlayoff) {
    return scored;
  }
  const scoreless =
    (SCORELESS_OVERTIMES / (SCORELESS_OVERTIMES + total(OVERTIMES))) **
    shareLeft;
  return scoreless * +isNew(score, score) + (1 - scoreless) * scored;
}

function overtimeChance(live: LiveScore, isNew: IsNewScore): number {
  const { away, home, isPlayoff, secondsLeft } = live;
  const length = isPlayoff ? QUARTER : 10 * 60;
  const shareLeft = Math.min(1, secondsLeft / length);
  const high = Math.max(away, home);
  const low = Math.min(away, home);
  if (high === low) {
    return levelOvertimeChance(high, shareLeft, isPlayoff, isNew);
  }
  const answers =
    high - low <= 3 ? ANSWERS_TO_FIELD_GOAL : ANSWERS_TO_TOUCHDOWN;
  const none = (answers[0][1] / total(answers)) ** shareLeft;
  const scored = answers.slice(1);
  return (
    none * +isNew(high, low) +
    scored.reduce((sum, [points, games]) => {
      const answered = low + points;
      const chance =
        answered === high
          ? levelOvertimeChance(high, shareLeft / 2, isPlayoff, isNew)
          : +isNew(high, answered);
      return sum + ((1 - none) * games * chance) / total(scored);
    }, 0)
  );
}

function bucket(starts: number[], value: number): number {
  let index = starts.length - 1;
  while (index > 0 && value < starts[index]) {
    index--;
  }
  return index;
}

const MAX_TRY_LEAD = (TRIES.length - 1) / 2;
// A bigger lead either way changes none of the rates.
const LEAD_LIMIT = MAX_TRY_LEAD + 6;
const LEADS = 2 * LEAD_LIMIT + 1;
const POINTS = [2, 3, 6, 7, 8];

// The chance that a team adds each of POINTS in one step, for every lead it can
// have. One flat list, because the loop below reads it millions of times.
function stepChances(time: number, minutes: number): Float64Array {
  const row = bucket(TIME_STARTS, time);
  const tries = time >= 3 * QUARTER ? LATE_TRIES : TRIES;
  const result = new Float64Array(LEADS * POINTS.length);
  for (let index = 0; index < LEADS; index++) {
    const lead = index - LEAD_LIMIT;
    const column = bucket(LEAD_STARTS, lead);
    const touchdown = TOUCHDOWNS[row][column] * minutes;
    const tryLead = Math.max(-MAX_TRY_LEAD, Math.min(MAX_TRY_LEAD, lead + 6));
    const shares = tries[tryLead + MAX_TRY_LEAD];
    result.set(
      [
        SAFETIES * minutes,
        FIELD_GOALS[row][column] * minutes,
        ...shares.map((share) => share * touchdown),
      ],
      index * POINTS.length,
    );
  }
  return result;
}

/** The chance, from 0 to 1, that the game ends on a new score. */
export function scorigamiChance(live: LiveScore, isNew: IsNewScore): number {
  const { away, home, isPlayoff, isOvertime, secondsLeft } = live;
  if (isOvertime) {
    return overtimeChance(live, isNew);
  }

  // chances[a * SIZE + h] is the chance once the away team has added a points
  // and the home team h. It starts at the end of regulation and works back.
  let chances = new Float64Array(SIZE * SIZE);
  for (let a = 0; a < SIZE; a++) {
    for (let h = 0; h < SIZE; h++) {
      chances[a * SIZE + h] =
        away + a === home + h
          ? levelOvertimeChance(away + a, 1, isPlayoff, isNew)
          : +isNew(away + a, home + h);
    }
  }

  const steps = Math.ceil(secondsLeft / STEP);
  const length = secondsLeft / steps;
  for (let step = 0; step < steps; step++) {
    const time = REGULATION - (step + 0.5) * length;
    const added = stepChances(time, length / 60);
    const before = new Float64Array(SIZE * SIZE);
    for (let a = 0; a < SIZE; a++) {
      for (let h = 0; h < SIZE; h++) {
        const now = chances[a * SIZE + h];
        const lead = Math.max(
          -LEAD_LIMIT,
          Math.min(LEAD_LIMIT, away + a - home - h),
        );
        const awayRow = (LEAD_LIMIT + lead) * POINTS.length;
        const homeRow = (LEAD_LIMIT - lead) * POINTS.length;
        let chance = now;
        for (let i = 0; i < POINTS.length; i++) {
          const nextAway = Math.min(MAX_ADDED, a + POINTS[i]) * SIZE + h;
          const nextHome = a * SIZE + Math.min(MAX_ADDED, h + POINTS[i]);
          chance +=
            added[awayRow + i] * (chances[nextAway] - now) +
            added[homeRow + i] * (chances[nextHome] - now);
        }
        before[a * SIZE + h] = chance;
      }
    }
    chances = before;
  }
  return chances[0];
}
