import { useMemo } from "react";
import { useFirstGames } from "@/components/hooks/useFirstGames";
import { isFinalGame } from "@/lib/gameStatus";
import { scoreKey, scorigamiChance } from "@/lib/scorigami/chance";
import { isTryPending, liveScoreOf, scorigamiOf } from "@/lib/scorigami/games";
import { Game } from "@/types/api-contract";
import OrigamiCrane from "./OrigamiCrane";
import { PANEL } from "./panel";

function percentText(chance: number): string {
  if (chance < 0.001) {
    return "Under 0.1%";
  }
  return chance > 0.999 ? "Over 99.9%" : `${(chance * 100).toFixed(1)}%`;
}

/** Marks a finished game that ended on a new score. For a closed card. */
export const ScorigamiMark: React.FC<{ game: Game }> = ({ game }) => {
  const { data: firstGames } = useFirstGames(
    isFinalGame(game.gameStatus) ? game.league : null,
    false,
  );
  return (
    firstGames &&
    scorigamiOf(game, firstGames) && (
      <div className="flex items-center gap-1.5 pt-1 text-sm font-bold">
        <OrigamiCrane className="w-6" />
        Scorigami
      </div>
    )
  );
};

// What an open card says: the chance that a live game ends on a score the league
// never had, whether it's on one now, and whether a finished game ended on one.
const Scorigami: React.FC<{ game: Game }> = ({ game }) => {
  const live = useMemo(() => liveScoreOf(game), [game]);
  const isFinal = isFinalGame(game.gameStatus);
  const { data: firstGames, error } = useFirstGames(
    live || isFinal ? game.league : null,
    !!live,
  );
  const chance = useMemo(
    () =>
      live && firstGames
        ? scorigamiChance(
            live,
            (one, other) => !(scoreKey(one, other) in firstGames),
          )
        : null,
    [live, firstGames],
  );

  let title = "Scorigami chance";
  let text = "";
  let note = "";
  if (isFinal) {
    const score = firstGames && scorigamiOf(game, firstGames);
    title = "Scorigami!";
    text = score ? `The first NFL game to end ${score}` : "";
  } else if (live && isTryPending(game)) {
    text = "Waiting for the extra point";
  } else if (live && chance !== null) {
    const score = scoreKey(live.away, live.home);
    text = percentText(chance);
    note =
      firstGames && !(score in firstGames)
        ? `${score} would be a scorigami`
        : "";
  } else if (live && error) {
    text = "Unavailable";
  }
  return (
    text && (
      <div className={`${PANEL} flex items-center gap-3 p-3`}>
        {isFinal && <OrigamiCrane className="w-14" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap justify-between gap-x-4">
            <span className="font-semibold">{title}</span>
            <span className={isFinal ? "" : "font-semibold tabular-nums"}>
              {text}
            </span>
          </div>
          {note && <div className="font-semibold">{note}</div>}
        </div>
      </div>
    )
  );
};

export default Scorigami;
