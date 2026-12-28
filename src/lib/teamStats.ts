import { StatScale, TeamStat } from "@/lib/leagues/statDisplayMaps";

type Stats = { [key: string]: string | undefined };

export interface TeamStatRow {
  key: string;
  label: string;
  isMain: boolean;
  left?: string;
  right?: string;
  // The left team's part of the bar, from 0 to 1. Null when there is nothing to
  // compare: both teams have zero, or one has no number.
  leftShare: number | null;
}

// A plain number isn't split, since it can be below zero.
const SEPARATORS: Record<StatScale, string | RegExp> = {
  number: " ",
  rate: /[-/]/,
  yards: "-",
  clock: ":",
};

// Null when the text isn't in the form the stat should have.
function toAmount(text: string, scale: StatScale): number | null {
  const [first, second] = text.split(SEPARATORS[scale]).map(Number.parseFloat);
  let amount = first;
  if (scale === "clock") {
    amount = first * 60 + second;
  } else if (scale === "yards") {
    amount = second;
  } else if (scale === "rate") {
    // No attempts is no success rather than an unknown.
    amount = second === 0 ? 0 : first / second;
  }
  // A team can lose more yards than it gains, and a bar can't go below zero.
  return Number.isFinite(amount) ? Math.max(0, amount) : null;
}

// ESPN writes made-attempted as "6-14", which reads like a record here.
function toText(stats: Stats | undefined, stat: TeamStat): string | undefined {
  const value = stats?.[stat.key];
  if (!value) {
    return undefined;
  }
  if (stat.attemptsKey) {
    const attempts = stats[stat.attemptsKey];
    return attempts ? `${value}/${attempts}` : undefined;
  }
  return stat.scale === "rate"
    ? value.replace("-", "/")
    : `${value}${stat.suffix ?? ""}`;
}

/** The stats that at least one team has a number for, in the order given. */
export function toTeamStatRows(
  toDisplay: TeamStat[],
  leftStats?: Stats,
  rightStats?: Stats,
): TeamStatRow[] {
  return toDisplay.flatMap((stat) => {
    const left = toText(leftStats, stat);
    const right = toText(rightStats, stat);
    if (!left && !right) {
      return [];
    }
    const scale = stat.scale ?? "number";
    const leftAmount = left ? toAmount(left, scale) : null;
    const rightAmount = right ? toAmount(right, scale) : null;
    const total = (leftAmount ?? 0) + (rightAmount ?? 0);
    return [
      {
        key: stat.key,
        label: stat.label,
        isMain: stat.isMain ?? false,
        left,
        right,
        leftShare:
          leftAmount == null || rightAmount == null || total === 0
            ? null
            : leftAmount / total,
      },
    ];
  });
}
