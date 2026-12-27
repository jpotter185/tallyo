import { useMemo } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/fetcher";
import { pastScoresUrl } from "@/lib/api/client";
import { scoreKey, scorigamiChance } from "@/lib/scorigami/chance";
import { liveScoreOf } from "@/lib/scorigami/games";
import { Game } from "@/types/api-contract";

const PAST_SCORES_REFRESH_MS = 5 * 60 * 1000;

function percentText(chance: number): string {
  if (chance < 0.001) {
    return "Under 0.1%";
  }
  return chance > 0.999 ? "Over 99.9%" : `${(chance * 100).toFixed(1)}%`;
}

// The chance that a live game ends on a score the league never had. There's no
// line until the past scores load, or when they can't.
const ScorigamiChance: React.FC<{ game: Game }> = ({ game }) => {
  const live = liveScoreOf(game);
  const { data: pastScores } = useSWR<string[]>(
    live ? pastScoresUrl(game.league) : null,
    fetcher,
    { refreshInterval: PAST_SCORES_REFRESH_MS },
  );
  const past = useMemo(
    () => (pastScores ? new Set(pastScores) : null),
    [pastScores],
  );
  // Working it out takes long enough to skip while the score and clock stand.
  const liveKey = JSON.stringify(live);
  const chance = useMemo(
    () =>
      past && liveKey !== "null"
        ? scorigamiChance(
            JSON.parse(liveKey),
            (one, other) => !past.has(scoreKey(one, other)),
          )
        : null,
    [past, liveKey],
  );
  return (
    chance !== null && (
      <div className="p-2 flex flex-col place-items-center items-center justify-center">
        Scorigami chance:
        <div>{percentText(chance)}</div>
      </div>
    )
  );
};

export default ScorigamiChance;
