import { Team } from "@/types/api-contract";

interface RankedNameProps {
  team: Team;
}

// The team's short name, after its place in the rankings if it has one.
const RankedName: React.FC<RankedNameProps> = ({ team }) => (
  <>
    {team.ranking && (
      <span className="mr-1 text-xs font-normal">{team.ranking}</span>
    )}
    {team.abbreviation}
  </>
);

export default RankedName;
