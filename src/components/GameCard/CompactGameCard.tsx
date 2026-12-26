import { Game } from "@/types/api-contract";
import { dateFormatter } from "@/lib/format/dateFormatter";
import {
  isScheduledGame,
  shouldShowGameChannel,
  shouldShowGameScore,
  shouldShowScheduledOrFinalDate,
} from "@/lib/gameStatus";
import { getGameSides } from "@/lib/gameLayout";
import { TeamOrder } from "@/lib/leagues/leagueConfig";
import CompactTeamCard from "../TeamCard/CompactTeamCard";

interface GameCompactProps {
  game: Game;
  teamOrder: TeamOrder;
}

const CompactGameCard: React.FC<GameCompactProps> = ({ game, teamOrder }) => {
  const { left, right } = getGameSides(game, teamOrder);

  return (
    <div>
      <CompactTeamCard
        team={left.team}
        score={left.score}
        winner={game.winner}
        possessionTeamId={game.possessionTeamId}
        showScore={shouldShowGameScore(game.gameStatus)}
      />
      <CompactTeamCard
        team={right.team}
        score={right.score}
        winner={game.winner}
        possessionTeamId={game.possessionTeamId}
        showScore={shouldShowGameScore(game.gameStatus)}
      />

      <div className="flex flex-col">
        {!isScheduledGame(game.gameStatus) && <div>{game.shortPeriod}</div>}
        {game.outs != null && (
          <div>
            {game.outs} {game.outs === 1 ? "Out" : "Outs"}
          </div>
        )}

        {game.headline && <div>{game.headline}</div>}
        {shouldShowScheduledOrFinalDate(game.gameStatus) && (
          <div>{dateFormatter.format(new Date(game.isoDate))}</div>
        )}
        {shouldShowGameChannel(game.gameStatus) && <div>{game.channel}</div>}
      </div>
    </div>
  );
};

export default CompactGameCard;
