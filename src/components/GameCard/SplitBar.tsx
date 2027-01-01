import { CSSProperties } from "react";
import { ModeColors } from "@/lib/teamColors";

export const colorVariables = ({ light, dark }: ModeColors) =>
  ({ "--bar": light, "--bar-dark": dark }) as CSSProperties;

// The left team is striped, so the teams differ by more than their color.
export const FILL = {
  left: "bg-[repeating-linear-gradient(-45deg,var(--bar)_0_4px,transparent_4px_6px)] dark:bg-[repeating-linear-gradient(-45deg,var(--bar-dark)_0_4px,transparent_4px_6px)]",
  right: "bg-(--bar) dark:bg-(--bar-dark)",
};

// Two teams' parts of a whole. It says nothing by itself, so put the numbers next
// to it.
const SplitBar: React.FC<{
  // From 0 to 1. Null when there is nothing to compare.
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

export default SplitBar;
