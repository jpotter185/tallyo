import { useMemo } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { pastScoresUrl } from "@/lib/api/client";
import { scoreKey, scorigamiChance } from "@/lib/scorigami/chance";
import { isTryPending, liveScoreOf } from "@/lib/scorigami/games";
import { Game } from "@/types/api-contract";

const PAST_SCORES_REFRESH_MS = 5 * 60 * 1000;

function percentText(chance: number): string {
  if (chance < 0.001) {
    return "Under 0.1%";
  }
  return chance > 0.999 ? "Over 99.9%" : `${(chance * 100).toFixed(1)}%`;
}

const ScorigamiChance: React.FC<{ game: Game }> = ({ game }) => {
  const live = useMemo(() => liveScoreOf(game), [game]);
  const { data: pastScores, error } = useSWR<string[]>(
    live ? pastScoresUrl(game.league) : null,
    fetcher,
    { refreshInterval: PAST_SCORES_REFRESH_MS },
  );
  const chance = useMemo(() => {
    if (!live || !pastScores) {
      return null;
    }
    const past = new Set(pastScores);
    return scorigamiChance(
      live,
      (one, other) => !past.has(scoreKey(one, other)),
    );
  }, [live, pastScores]);
  let text = "";
  if (live && isTryPending(game)) {
    text = "Waiting for the extra point";
  } else if (chance !== null) {
    text = percentText(chance);
  } else if (live && error) {
    text = "Unavailable";
  }
  return (
    text && (
      <div className="p-2 flex flex-col place-items-center items-center justify-center">
        Scorigami chance:
        <div>{text}</div>
      </div>
    )
  );
};

export default ScorigamiChance;
