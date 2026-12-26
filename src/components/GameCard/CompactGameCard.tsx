import { Game } from "@/types/api-contract";
import { dayFormatter, timeFormatter } from "@/lib/format/dateFormatter";
import {
  isFinalGame,
  isLiveDashboardGame,
  isScheduledGame,
  shouldShowGameChannel,
  shouldShowGameScore,
} from "@/lib/gameStatus";
import { getGameSides, getWinnerId } from "@/lib/gameLayout";
import { TeamOrder } from "@/lib/leagues/leagueConfig";
import CompactTeamCard from "../TeamCard/CompactTeamCard";

interface GameCompactProps {
  game: Game;
  teamOrder: TeamOrder;
  // Whether a game that hasn't started shows its day. A finished one always
  // does.
  showDay: boolean;
}

const CompactGameCard: React.FC<GameCompactProps> = ({
  game,
  teamOrder,
  showDay,
}) => {
  const { left, right } = getGameSides(game, teamOrder);
  const winner = getWinnerId(game);
  const start = new Date(game.isoDate);

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {[left, right].map((side) => (
            <CompactTeamCard
              key={side.statSide}
              team={side.team}
              score={side.score}
              winner={winner}
              possessionTeamId={game.possessionTeamId}
              showScore={shouldShowGameScore(game.gameStatus)}
            />
          ))}
        </div>
        <div className="w-24 shrink-0 self-stretch flex flex-col justify-center border-l border-gray-500 pl-3 text-sm">
          <div className="font-bold">
            {isScheduledGame(game.gameStatus)
              ? timeFormatter.format(start)
              : game.shortPeriod}
          </div>
          {game.outs != null && (
            <div>
              {game.outs} {game.outs === 1 ? "Out" : "Outs"}
            </div>
          )}
          {(isFinalGame(game.gameStatus) ||
            (showDay && !isLiveDashboardGame(game))) && (
            <div>{dayFormatter.format(start)}</div>
          )}
          {shouldShowGameChannel(game.gameStatus) && (
            <div className="break-words">{game.channel}</div>
          )}
        </div>
      </div>
      {game.headline && <div className="pt-1 text-sm">{game.headline}</div>}
    </div>
  );
};

export default CompactGameCard;
