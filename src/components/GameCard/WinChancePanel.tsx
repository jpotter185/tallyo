import { GameSide } from "@/lib/gameLayout";
import { WinChance } from "@/lib/situation";
import { getTeamColors } from "@/lib/teamColors";
import SplitBar from "./SplitBar";
import { MUTED_TEXT, PANEL } from "./panel";

interface WinChancePanelProps {
  left: GameSide;
  right: GameSide;
  chance: WinChance;
}

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

// ESPN's own estimate. It stays out of the odds box and says whose it is, so that
// nobody reads it as a sportsbook's.
const WinChancePanel: React.FC<WinChancePanelProps> = ({
  left,
  right,
  chance,
}) => {
  const total = chance.left + chance.right;
  return (
    <div className={`${PANEL} p-3`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">Chance to win</span>
        <span className={`text-[0.875em] ${MUTED_TEXT}`}>
          ESPN&apos;s estimate
        </span>
      </div>
      <div className="flex justify-between gap-4 pt-1 font-semibold tabular-nums">
        <span>
          {left.team.abbreviation} {percent(chance.left)}
        </span>
        <span>
          {right.team.abbreviation} {percent(chance.right)}
        </span>
      </div>
      <SplitBar
        leftShare={total > 0 ? chance.left / total : null}
        colors={getTeamColors(left.team, right.team)}
      />
    </div>
  );
};

export default WinChancePanel;
