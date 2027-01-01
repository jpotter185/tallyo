import { Play, PlayByPlay, PlayGroup, PlayPeriod } from "@/types/api-contract";

// The period to show: the picked one, else the latest of a live game and the
// first of a finished one.
export function shownPeriod(
  plays: PlayByPlay,
  picked: number | null,
  newestFirst: boolean,
): PlayPeriod | undefined {
  return (
    plays.periods.find((period) => period.number === picked) ??
    plays.periods.at(newestFirst ? -1 : 0)
  );
}

export function inOrder<T>(items: T[], newestFirst: boolean): T[] {
  return newestFirst ? [...items].reverse() : items;
}

// The score after a group's last play. Soccer's plays have none.
export function scoreAfter(group: PlayGroup): Play | undefined {
  const last = group.plays.at(-1);
  return last?.homeScore != null && last.awayScore != null ? last : undefined;
}

// What a drive is called until it has a result: the last one of a live game is
// still being played.
export function groupName(
  plays: PlayByPlay,
  group: PlayGroup,
  isLive: boolean,
): string {
  const isLast = plays.periods.at(-1)?.groups.at(-1)?.id === group.id;
  return (
    group.title ??
    group.result ??
    (isLive && isLast ? "Current drive" : "Drive")
  );
}

// Where and when a drive began, like "From BAL 26 at 4:43". One that began in an
// earlier quarter than the one it's listed in says so.
export function driveStart(
  plays: PlayByPlay,
  group: PlayGroup,
  period: number,
): string {
  const quarter = plays.periods.find(
    ({ number }) => number === group.startPeriod,
  );
  const time = [
    group.startClock && `at ${group.startClock}`,
    quarter && quarter.number !== period && `in the ${quarter.label}`,
  ];
  const text = [group.startPosition && `from ${group.startPosition}`, ...time]
    .filter(Boolean)
    .join(" ");
  return text && text[0].toUpperCase() + text.slice(1);
}
