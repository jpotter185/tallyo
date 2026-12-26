import Image from "next/image";
import { Team } from "@/types/api-contract";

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
      {team.logo && (
        <Image
          src={team.logo}
          alt=""
          width={24}
          height={24}
          className="pointer-events-none"
        />
      )}
      <div className="flex items-center gap-1">
        <div>
          {team.ranking ? team.ranking + team.abbreviation : team.abbreviation}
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
