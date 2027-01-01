import { Game } from "@/types/api-contract";
import { dayFormatter, timeFormatter } from "@/lib/format/dateFormatter";
import {
  isScheduledGame,
  shouldShowGameChannel,
  shouldShowGameScore,
  shouldShowScheduledOrFinalDate,
} from "@/lib/gameStatus";
import { getGameSides, getWinnerId } from "@/lib/gameLayout";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import FullsizeTeamCard from "../TeamCard/FullsizeTeamCard";
import { MUTED_TEXT } from "./panel";

interface GameHeaderProps {
  game: Game;
  league: LeagueRuntimeConfig;
}

// The score at the top of an open game. GameCard puts it in the button that
// closes the game, so it holds nothing else that can be tapped.
const FullSizeGameHeader: React.FC<GameHeaderProps> = ({ game, league }) => {
  const { left, right } = getGameSides(game, league.teamOrder);
  const winner = getWinnerId(game);
  const leagueSupportsLiveDetails = league.supportsLiveDetails;
  const start = new Date(game.isoDate);

  return (
    <div className="grid grid-cols-3 place-items-center items-center justify-center p-2">
      {/* Left-side team info */}
      <FullsizeTeamCard
        team={left.team}
        score={left.score}
        winner={winner}
        possessionTeamId={game.possessionTeamId}
        showTimeouts={league.showTimeouts}
        gameStatus={game.gameStatus}
        homeTeam={false}
        showScore={shouldShowGameScore(game.gameStatus)}
        record={left.record}
        timeouts={left.timeouts}
        supportsLiveDetails={leagueSupportsLiveDetails}
      />

      {/* Game info */}
      <div className="flex flex-col whitespace-nowrap place-items-center items-center justify-center">
        <div className="font-semibold">
          {isScheduledGame(game.gameStatus)
            ? timeFormatter.format(start)
            : game.shortPeriod}
        </div>
        {shouldShowGameChannel(game.gameStatus) && (
          <div className={`text-sm ${MUTED_TEXT}`}>{game.channel}</div>
        )}
        {shouldShowScheduledOrFinalDate(game.gameStatus) && (
          <div className={`text-sm ${MUTED_TEXT}`}>
            {dayFormatter.format(start)}
          </div>
        )}
      </div>
      {/* Right-side team info */}
      <FullsizeTeamCard
        team={right.team}
        score={right.score}
        winner={winner}
        possessionTeamId={game.possessionTeamId}
        showTimeouts={league.showTimeouts}
        gameStatus={game.gameStatus}
        homeTeam={true}
        showScore={shouldShowGameScore(game.gameStatus)}
        record={right.record}
        timeouts={right.timeouts}
        supportsLiveDetails={leagueSupportsLiveDetails}
      />
    </div>
  );
};

export default FullSizeGameHeader;
