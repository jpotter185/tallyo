import { Game, Team } from "@/types/api-contract";
import { isFinalGame } from "./gameStatus";
import { TeamOrder } from "./leagues/leagueConfig";

export type GameSide = {
  team: Team;
  score?: string;
  record?: string;
  timeouts?: number;
  statSide: "homeStats" | "awayStats";
};

export function getGameSides(
  game: Game,
  teamOrder: TeamOrder,
): { left: GameSide; right: GameSide } {
  const homeSide: GameSide = {
    team: game.homeTeam,
    score: game.homeScore,
    record: game.homeRecordAtTimeOfGame,
    timeouts: game.homeTimeouts,
    statSide: "homeStats",
  };
  const awaySide: GameSide = {
    team: game.awayTeam,
    score: game.awayScore,
    record: game.awayRecordAtTimeOfGame,
    timeouts: game.awayTimeouts,
    statSide: "awayStats",
  };

  return teamOrder === "home-left"
    ? { left: homeSide, right: awaySide }
    : { left: awaySide, right: homeSide };
}

// The winning team's id. The backend leaves the winner out of some finished
// games, so those go by the score. A level score has no winner here: only the
// backend knows who won a shootout.
export function getWinnerId(game: Game): string | undefined {
  if (game.winner) {
    return game.winner.toString();
  }
  if (!isFinalGame(game.gameStatus) || !game.homeScore || !game.awayScore) {
    return undefined;
  }
  const lead = Number(game.homeScore) - Number(game.awayScore);
  if (!lead) {
    return undefined;
  }
  const winner = lead > 0 ? game.homeTeam : game.awayTeam;
  return winner.teamKey.teamId.toString();
}
