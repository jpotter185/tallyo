import { CSSProperties, useState } from "react";
import TeamLogo from "../TeamLogo";
import { GameSide } from "@/lib/gameLayout";
import { ModeColors, getTeamColors } from "@/lib/teamColors";
import { TeamStatRow } from "@/lib/teamStats";
import { MUTED_TEXT, PANEL } from "./panel";

interface TeamStatBarsProps {
  left: GameSide;
  right: GameSide;
  rows: TeamStatRow[];
}

const colorVariables = ({ light, dark }: ModeColors) =>
  ({ "--bar": light, "--bar-dark": dark }) as CSSProperties;

// The left team is striped, so the teams differ by more than their color.
const FILL = {
  left: "bg-[repeating-linear-gradient(-45deg,var(--bar)_0_4px,transparent_4px_6px)] dark:bg-[repeating-linear-gradient(-45deg,var(--bar-dark)_0_4px,transparent_4px_6px)]",
  right: "bg-(--bar) dark:bg-(--bar-dark)",
};

const TeamStatBars: React.FC<TeamStatBarsProps> = ({ left, right, rows }) => {
  const [showsAll, setShowsAll] = useState(false);
  const colors = getTeamColors(left.team, right.team);
  const mainRows = rows.filter((row) => row.isMain);
  // Older games can have only some of the stats.
  const canShowMore = mainRows.length > 0 && mainRows.length < rows.length;
  const shownRows = canShowMore && !showsAll ? mainRows : rows;

  return (
    <div className={PANEL}>
      <div
        aria-hidden="true"
        className="flex items-center justify-between px-3 pt-3 font-semibold"
      >
        <span className="flex items-center gap-2">
          <span
            className={`h-3 w-5 rounded-sm ${FILL.left}`}
            style={colorVariables(colors.left)}
          />
          <TeamLogo logo={left.team.logo} />
          {left.team.abbreviation}
        </span>
        <span className="flex items-center gap-2">
          {right.team.abbreviation}
          <TeamLogo logo={right.team.logo} />
          <span
            className={`h-3 w-5 rounded-sm ${FILL.right}`}
            style={colorVariables(colors.right)}
          />
        </span>
      </div>
      <ul role="list" className="flex flex-col gap-3 p-3">
        {shownRows.map((row) => (
          <li key={row.key}>
            <span className="sr-only">
              {row.label}: {left.team.abbreviation} {row.left ?? "none"},{" "}
              {right.team.abbreviation} {row.right ?? "none"}
            </span>
            <div aria-hidden="true">
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2">
                <span className="font-semibold tabular-nums">
                  {row.left ?? "-"}
                </span>
                <span className={`text-center text-[0.875em] ${MUTED_TEXT}`}>
                  {row.label}
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {row.right ?? "-"}
                </span>
              </div>
              <StatBar leftShare={row.leftShare} colors={colors} />
            </div>
          </li>
        ))}
      </ul>
      {canShowMore && (
        <button
          type="button"
          onClick={() => setShowsAll((shows) => !shows)}
          className="min-h-11 w-full border-t border-neutral-200 dark:border-neutral-700 px-3 font-medium cursor-pointer touch-manipulation focus-visible:-outline-offset-2"
        >
          {showsAll ? "Show main stats" : "Show all team stats"}
        </button>
      )}
    </div>
  );
};

const StatBar: React.FC<{
  leftShare: number | null;
  colors: { left: ModeColors; right: ModeColors };
}> = ({ leftShare, colors }) => {
  if (leftShare === null) {
    return (
      <div className="mt-1 h-2 rounded-full border border-current opacity-40" />
    );
  }
  return (
    <div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full">
      {(["left", "right"] as const).map((side) => {
        const share = side === "left" ? leftShare : 1 - leftShare;
        return (
          share > 0 && (
            <div
              key={side}
              className={`min-w-1 basis-0 ${FILL[side]}`}
              style={{ ...colorVariables(colors[side]), flexGrow: share }}
            />
          )
        );
      })}
    </div>
  );
};

export default TeamStatBars;
