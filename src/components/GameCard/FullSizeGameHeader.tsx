import { Game } from "@/types/api-contract";
import {
  isScheduledGame,
  shouldShowGameChannel,
  shouldShowGameScore,
  shouldShowLiveGameDetails,
} from "@/lib/gameStatus";
import { getGameSides, getWinnerId } from "@/lib/gameLayout";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import FullsizeTeamCard from "../TeamCard/FullsizeTeamCard";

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
  const canShowLiveDetails =
    leagueSupportsLiveDetails && shouldShowLiveGameDetails(game.gameStatus);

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
        {!isScheduledGame(game.gameStatus) && <div>{game.shortPeriod}</div>}
        {canShowLiveDetails && <div className="text-xs">{game.down}</div>}
        {canShowLiveDetails && (
          <div className="text-xs">{game.ballLocation}</div>
        )}
        {canShowLiveDetails && game.balls != null && game.strikes != null && (
          <div className="text-xs">
            {game.balls}-{game.strikes}
            {game.outs != null &&
              `, ${game.outs} ${game.outs === 1 ? "Out" : "Outs"}`}
          </div>
        )}
        {shouldShowGameChannel(game.gameStatus) && (
          <div className="text-xs">{game.channel}</div>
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
