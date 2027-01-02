// How a stat's text turns into the amount its bar compares:
// - number: the number itself, like "372" or ".242"
// - rate: the share that worked, from "6-14" (made-attempted)
// - yards: the yards in "7-70" (penalties-yards)
// - clock: the time in "24:20"
export type StatScale = "number" | "rate" | "yards" | "clock";

export interface TeamStat {
  key: string;
  label: string;
  scale?: StatScale;
  // Another stat that has the attempts, when they aren't part of the text.
  attemptsKey?: string;
  suffix?: string;
  // Main stats always show. The others are behind "Show all".
  isMain?: boolean;
}

export const footballStatsToDisplay: TeamStat[] = [
  { key: "totalYards", label: "Total Yards", isMain: true },
  { key: "netPassingYards", label: "Passing Yards", isMain: true },
  { key: "rushingYards", label: "Rushing Yards", isMain: true },
  { key: "turnovers", label: "Turnovers", isMain: true },
  { key: "firstDowns", label: "1st Downs", isMain: true },
  {
    key: "totalPenaltiesYards",
    label: "Penalties-Yards",
    scale: "yards",
    isMain: true,
  },
  { key: "thirdDownEff", label: "3rd Down", scale: "rate", isMain: true },
  { key: "fourthDownEff", label: "4th Down", scale: "rate", isMain: true },
  // The NFL only: ESPN has no red zone stat for college.
  { key: "redZoneAttempts", label: "Red Zone", scale: "rate", isMain: true },
  { key: "possessionTime", label: "Possession", scale: "clock", isMain: true },
  { key: "yardsPerPass", label: "Yards Per Pass" },
  { key: "yardsPerRushAttempt", label: "Yards Per Rush" },
  { key: "firstDownsPassing", label: "Passing 1st Downs" },
  { key: "firstDownsRushing", label: "Rushing 1st Downs" },
  { key: "totalDrives", label: "Total Drives" },
];

export const hockeyStatsToDisplay: TeamStat[] = [
  { key: "shotsTotal", label: "Shots", isMain: true },
  {
    key: "powerPlayGoals",
    label: "Power Play",
    scale: "rate",
    attemptsKey: "powerPlayOpportunities",
    isMain: true,
  },
  {
    key: "faceoffPercent",
    label: "Faceoffs Won",
    suffix: "%",
    isMain: true,
  },
  { key: "hits", label: "Hits", isMain: true },
  { key: "blockedShots", label: "Blocked Shots", isMain: true },
  { key: "takeaways", label: "Takeaways", isMain: true },
  { key: "giveaways", label: "Giveaways", isMain: true },
  { key: "penaltyMinutes", label: "Penalty Minutes", isMain: true },
  { key: "penalties", label: "Penalties" },
  { key: "shortHandedGoals", label: "Short-Handed Goals" },
];

// Baseball team stats arrive flattened from grouped box scores; keys are
// "<group>.<statName>" (see EspnBoxScoreMapper in the backend).
export const baseballStatsToDisplay: TeamStat[] = [
  { key: "batting.hits", label: "Hits", isMain: true },
  { key: "batting.avg", label: "Batting Average", isMain: true },
  { key: "batting.homeRuns", label: "Home Runs", isMain: true },
  { key: "batting.walks", label: "Walks", isMain: true },
  { key: "batting.strikeouts", label: "Strikeouts", isMain: true },
  { key: "batting.stolenBases", label: "Stolen Bases", isMain: true },
  { key: "batting.runnersLeftOnBase", label: "Left On Base", isMain: true },
  { key: "fielding.errors", label: "Errors", isMain: true },
  { key: "batting.runs", label: "Runs" },
  { key: "batting.RBIs", label: "RBIs" },
  { key: "batting.doubles", label: "Doubles" },
  { key: "batting.triples", label: "Triples" },
  { key: "pitching.pitches", label: "Pitches Thrown" },
];

export const basketballStatsToDisplay: TeamStat[] = [
  {
    key: "fieldGoalsMade-fieldGoalsAttempted",
    label: "Field Goals",
    scale: "rate",
    isMain: true,
  },
  {
    key: "threePointFieldGoalsMade-threePointFieldGoalsAttempted",
    label: "3-Pointers",
    scale: "rate",
    isMain: true,
  },
  {
    key: "freeThrowsMade-freeThrowsAttempted",
    label: "Free Throws",
    scale: "rate",
    isMain: true,
  },
  { key: "totalRebounds", label: "Rebounds", isMain: true },
  { key: "assists", label: "Assists", isMain: true },
  { key: "totalTurnovers", label: "Turnovers", isMain: true },
  { key: "steals", label: "Steals", isMain: true },
  { key: "blocks", label: "Blocks", isMain: true },
  { key: "offensiveRebounds", label: "Offensive Rebounds" },
  { key: "pointsInPaint", label: "Points In The Paint" },
  { key: "fastBreakPoints", label: "Fast Break Points" },
  { key: "turnoverPoints", label: "Points Off Turnovers" },
  { key: "fouls", label: "Fouls" },
  { key: "largestLead", label: "Largest Lead" },
  { key: "leadPercentage", label: "Time In The Lead", suffix: "%" },
];

export const soccerStatsToDisplay: TeamStat[] = [
  { key: "possessionPct", label: "Possession", suffix: "%", isMain: true },
  { key: "totalShots", label: "Shots", isMain: true },
  { key: "shotsOnTarget", label: "Shots On Target", isMain: true },
  { key: "wonCorners", label: "Corners", isMain: true },
  { key: "saves", label: "Saves", isMain: true },
  { key: "foulsCommitted", label: "Fouls", isMain: true },
  { key: "yellowCards", label: "Yellow Cards", isMain: true },
  { key: "redCards", label: "Red Cards", isMain: true },
  { key: "offsides", label: "Offsides" },
];
