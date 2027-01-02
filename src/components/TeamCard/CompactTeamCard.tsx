import { Team } from "@/types/api-contract";
import TeamLogo from "../TeamLogo";
import RankedName from "./RankedName";

interface TeamCardProps {
  team: Team;
  score?: string;
  winner?: string;
  possessionTeamId?: string;
  showScore: boolean;
}

const CompactTeamCard: React.FC<TeamCardProps> = ({
  team,
  score,
  winner,
  possessionTeamId,
  showScore,
}) => {
  const teamId = team.teamKey.teamId.toString();
  // Nobody is set apart until there's a winner.
  const isLoser = !!winner && winner !== teamId;

  return (
    <div
      className={`grid grid-cols-[auto_1fr_auto] items-center gap-2 h-7 ${
        isLoser ? "opacity-75" : "font-bold"
      }`}
    >
      {/* Small colleges can be without a logo, and the name keeps its place. */}
      {team.logo ? (
        <TeamLogo logo={team.logo} className="pointer-events-none" />
      ) : (
        <div className="size-6" />
      )}
      <div className="flex items-center gap-1">
        <div>
          <RankedName team={team} />
        </div>
        {possessionTeamId === teamId && (
          <svg
            width="16"
            height="16"
            viewBox="0 0 120 50"
            xmlns="http://www.w3.org/2000/svg"
            className="inline-block text-base"
          >
            <polygon points="10,25 60,5 110,25 60,45" fill="currentColor" />
          </svg>
        )}
      </div>
      <div className="tabular-nums">{showScore ? score : ""}</div>
    </div>
  );
};

export default CompactTeamCard;
