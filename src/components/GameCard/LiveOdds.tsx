import { GameOdd } from "@/types/api-contract";
import { GameSide } from "@/lib/gameLayout";
import TeamLogo from "../TeamLogo";
import { MUTED_TEXT, PANEL } from "./panel";

interface LiveOddsProps {
  left: GameSide;
  right: GameSide;
  odds: GameOdd;
}

// The betting odds right now, with the line from before the game to compare. ESPN
// words them, and sends "OFF" while no bets are taken, for example after a score.
const LiveOdds: React.FC<LiveOddsProps> = ({ left, right, odds }) => {
  const { live, spreadText } = odds;
  if (!live) {
    return null;
  }
  const teamOdds = {
    homeStats: [live.homeSpread, live.homeMoneyLine],
    awayStats: [live.awaySpread, live.awayMoneyLine],
  };

  return (
    <div className={`${PANEL} my-2 p-3`}>
      <table className="w-full">
        <thead>
          <tr>
            <th scope="col" className="text-left font-semibold">
              Live odds
            </th>
            {["Spread", "Moneyline"].map((label) => (
              <th
                key={label}
                scope="col"
                className={`text-right text-[0.875em] font-normal ${MUTED_TEXT}`}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[left, right].map(({ team, statSide }) => (
            <tr key={statSide}>
              <th scope="row" className="pt-2 font-semibold">
                <span className="flex items-center gap-2">
                  <TeamLogo logo={team.logo} />
                  {team.abbreviation}
                </span>
              </th>
              {teamOdds[statSide].map((value, index) => (
                <td
                  key={index}
                  className="pt-2 text-right font-semibold tabular-nums"
                >
                  {value ?? "-"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div
        className={`flex flex-wrap justify-between gap-x-4 pt-2 text-[0.875em] ${MUTED_TEXT}`}
      >
        {live.drawMoneyLine && <div>Draw {live.drawMoneyLine}</div>}
        {live.overUnder && <div>Over/under {live.overUnder}</div>}
        {spreadText && <div>Before the game: {spreadText}</div>}
      </div>
    </div>
  );
};

export default LiveOdds;
