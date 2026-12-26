import type { PlayerStatGroup } from "@/types/api-contract";

// The players' values in one column of a stat table, by the column's label.
type Column = (label: string) => string[];
type Total = (column: Column) => string | null;

// Adding up gives nothing when a column is missing or a value isn't a number,
// since a total that skips a player would look right and be wrong.
function sum(values: string[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const numbers = values.map((value) =>
    value.trim() === "" ? NaN : Number(value),
  );
  return numbers.some(Number.isNaN)
    ? null
    : numbers.reduce((total, number) => total + number, 0);
}

// Both halves of pairs like 18/27, 2-14 or 88-57.
function sumPairs(values: string[]): [number, number] | null {
  const pairs = values.map((value) => value.match(/^(\d+)[/-](\d+)$/));
  const first = sum(pairs.map((pair) => pair?.[1] ?? ""));
  const second = sum(pairs.map((pair) => pair?.[2] ?? ""));
  return first === null || second === null ? null : [first, second];
}

// Rounds halves up, as ESPN does for the players' averages. Halves are often
// stored a hair under, like 9.95 as 9.9499..., hence the nudge. Adding 0 turns
// a "-0.0" into "0.0".
function average(total: number | null, count: number | null): string | null {
  if (total === null || count === null) {
    return null;
  }
  const exact = count === 0 ? 0 : total / count;
  return (Math.round((exact + 1e-9) * 10) / 10 + 0).toFixed(1);
}

const added =
  (label: string): Total =>
  (column) =>
    sum(column(label))?.toString() ?? null;

const pair =
  (label: string, separator: "/" | "-"): Total =>
  (column) =>
    sumPairs(column(label))?.join(separator) ?? null;

const yardsPer =
  (label: string): Total =>
  (column) =>
    average(sum(column("YDS")), sum(column(label)));

const longest: Total = (column) => {
  const values = column("LONG");
  return sum(values) === null ? null : String(Math.max(...values.map(Number)));
};

// The NFL counts a sack's lost yards against the team's passing, though not the
// quarterback's. College counts them as rushing, already in the quarterback's
// rushing line, and its tables have no sacks column.
const netPassingYards: Total = (column) => {
  if (column("SACKS").length === 0) {
    return added("YDS")(column);
  }
  const yards = sum(column("YDS"));
  const sacks = sumPairs(column("SACKS"));
  return yards === null || sacks === null ? null : String(yards - sacks[1]);
};

// From the yards before sacks, like ESPN's, so not the yards shown beside it.
const yardsPerPass: Total = (column) => {
  const passes = sumPairs(column("C/ATT"));
  return passes && average(sum(column("YDS")), passes[1]);
};

const fieldGoalPercentage: Total = (column) => {
  const kicks = sumPairs(column("FG"));
  return kicks && average(kicks[0] * 100, kicks[1]);
};

// The NFL's passer rating, from the team's numbers. Sacks don't count in it.
const passerRating: Total = (column) => {
  // ESPN's own rounding of a half varies, so a lone passer's rating is copied.
  const ratings = column("RTG");
  if (ratings.length === 1) {
    return ratings[0];
  }
  const passes = sumPairs(column("C/ATT"));
  const yards = sum(column("YDS"));
  const touchdowns = sum(column("TD"));
  const interceptions = sum(column("INT"));
  if (
    !passes ||
    passes[1] === 0 ||
    yards === null ||
    touchdowns === null ||
    interceptions === null
  ) {
    return null;
  }
  const [completions, attempts] = passes;
  const parts = [
    (completions / attempts - 0.3) * 5,
    (yards / attempts - 3) * 0.25,
    (touchdowns / attempts) * 20,
    2.375 - (interceptions / attempts) * 25,
  ];
  const rating = parts.reduce(
    (total, part) => total + Math.min(Math.max(part, 0), 2.375),
    0,
  );
  return ((rating / 6) * 100).toFixed(1);
};

// 2.1 innings are two innings and one out, so 2.1 and 0.2 make 3.0.
const innings: Total = (column) => {
  const outs = sum(
    column("IP").map((value) => {
      const parts = value.match(/^(\d+)(?:\.([012]))?$/);
      return parts ? String(Number(parts[1]) * 3 + Number(parts[2] ?? 0)) : "";
    }),
  );
  return outs === null ? null : `${Math.floor(outs / 3)}.${outs % 3}`;
};

const addedColumns = (...labels: string[]): Record<string, Total> =>
  Object.fromEntries(labels.map((label) => [label, added(label)]));

const returns = {
  ...addedColumns("NO", "YDS", "TD"),
  AVG: yardsPer("NO"),
  LONG: longest,
};

// How each column of a table totals. A column that isn't here stays blank: QBR
// can't be worked out from the box score, and AVG, OBP, SLG and ERA in baseball
// are for the season. A table that isn't here gets no total.
const TOTALS: Record<string, Record<string, Total>> = {
  passing: {
    ...addedColumns("TD", "INT"),
    "C/ATT": pair("C/ATT", "/"),
    YDS: netPassingYards,
    AVG: yardsPerPass,
    SACKS: pair("SACKS", "-"),
    RTG: passerRating,
  },
  rushing: {
    ...addedColumns("CAR", "YDS", "TD"),
    AVG: yardsPer("CAR"),
    LONG: longest,
  },
  receiving: {
    ...addedColumns("REC", "YDS", "TD", "TGTS"),
    AVG: yardsPer("REC"),
    LONG: longest,
  },
  defensive: addedColumns(
    "TOT",
    "SOLO",
    "SACKS",
    "TFL",
    "PD",
    "QB HTS",
    "QB HUR",
    "TD",
  ),
  interceptions: addedColumns("INT", "YDS", "TD"),
  fumbles: addedColumns("FUM", "LOST", "REC"),
  kickReturns: returns,
  puntReturns: returns,
  kicking: {
    FG: pair("FG", "/"),
    PCT: fieldGoalPercentage,
    LONG: longest,
    XP: pair("XP", "/"),
    PTS: added("PTS"),
  },
  punting: {
    ...addedColumns("NO", "YDS", "TB", "In 20"),
    AVG: yardsPer("NO"),
    LONG: longest,
  },
  batting: {
    ...addedColumns("AB", "R", "H", "RBI", "HR", "BB", "K", "#P"),
    "H-AB": pair("H-AB", "-"),
  },
  pitching: {
    ...addedColumns("H", "R", "ER", "BB", "K", "HR", "PC"),
    IP: innings,
    "PC-ST": pair("PC-ST", "-"),
  },
};

// Before a baseball game its tables hold the lineup's season stats, which don't
// make a team total. Only a table of the game itself has these columns.
const GAME_COLUMNS: Record<string, string> = {
  batting: "H-AB",
  pitching: "PC-ST",
};

// The team's line for a stat table, one value per label with null where there's
// no right number, or null for a table that has no total.
export function teamTotals({
  category,
  labels,
  players,
}: PlayerStatGroup): (string | null)[] | null {
  const totals = TOTALS[category];
  const gameColumn = GAME_COLUMNS[category];
  if (
    !totals ||
    players.length === 0 ||
    (gameColumn && !labels.includes(gameColumn))
  ) {
    return null;
  }
  const column: Column = (label) => {
    const index = labels.indexOf(label);
    return index < 0 ? [] : players.map(({ stats }) => stats[index] ?? "");
  };
  return labels.map((label) => totals[label]?.(column) ?? null);
}
