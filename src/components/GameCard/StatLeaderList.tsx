import { StatLeader } from "@/types/api-contract";
import { GameSide } from "@/lib/gameLayout";
import TeamLogo from "../TeamLogo";
import { MUTED_TEXT, PANEL, PANEL_ROWS } from "./panel";

interface StatLeaderListProps {
  left: GameSide;
  right: GameSide;
  // Keyed by stat name and team id, like "passingYards-10".
  leaders: Map<string, StatLeader>;
}

// Each stat's best player on either team, across from each other.
const StatLeaderList: React.FC<StatLeaderListProps> = ({
  left,
  right,
  leaders,
}) => {
  const statNames = [
    ...new Set(Array.from(leaders.values(), ({ name }) => name)),
  ].filter(Boolean);

  return (
    <div className={`${PANEL} ${PANEL_ROWS}`}>
      <div className="flex justify-between px-3 py-2 font-semibold">
        <div className="flex items-center gap-2">
          <TeamLogo logo={left.team.logo} />
          {left.team.abbreviation}
        </div>
        <div className="flex items-center gap-2">
          {right.team.abbreviation}
          <TeamLogo logo={right.team.logo} />
        </div>
      </div>
      {statNames.map((statName) => {
        const [leftLeader, rightLeader] = [left, right].map(({ team }) =>
          leaders.get(`${statName}-${team.teamKey.teamId}`),
        );
        if (!leftLeader && !rightLeader) {
          return null;
        }

        return (
          <div key={statName} className="p-3">
            <div className={`text-center text-[0.8125em] ${MUTED_TEXT}`}>
              {leftLeader?.displayName || rightLeader?.displayName}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Leader leader={leftLeader} />
              <Leader leader={rightLeader} className="text-right" />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Leader: React.FC<{ leader?: StatLeader; className?: string }> = ({
  leader,
  className = "",
}) => (
  <div className={`min-w-0 break-words ${className}`}>
    <div className="font-semibold">
      {leader?.playerShortName ?? leader?.playerName ?? "-"}
    </div>
    <div className="text-[0.875em] tabular-nums">{leader?.displayValue}</div>
  </div>
);

export default StatLeaderList;
