import { Game } from "@/types/api-contract";
import { currentSituation, lastPlayOf } from "@/lib/situation";
import { MUTED_TEXT, PANEL, PANEL_ROWS } from "./panel";

interface PlayPanelProps {
  game: Game;
  // Whether the game is on and its league has a down or a count.
  showsSituation: boolean;
}

// The down or count right now, and the last play with the down it was run on.
// Each has its own row and name, since the two downs are easy to mix up.
const PlayPanel: React.FC<PlayPanelProps> = ({ game, showsSituation }) => {
  const now = showsSituation ? currentSituation(game) : "";
  const lastPlay = lastPlayOf(game);
  if (!now && !lastPlay) {
    return null;
  }

  return (
    <div className={`${PANEL} ${PANEL_ROWS}`}>
      {now && (
        <div className="flex flex-wrap justify-between gap-x-4 px-3 py-2 font-semibold">
          <span>Now</span>
          <span className="tabular-nums">{now}</span>
        </div>
      )}
      {lastPlay && (
        <div className="px-3 py-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="font-semibold">Last play</span>
            {lastPlay.when && (
              <span className={`text-[0.875em] tabular-nums ${MUTED_TEXT}`}>
                {lastPlay.when}
              </span>
            )}
          </div>
          <div className="break-words">{lastPlay.text}</div>
        </div>
      )}
    </div>
  );
};

export default PlayPanel;
