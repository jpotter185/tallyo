import { Game, ScoringPlay } from "@/types/api-contract";
import { GameSide } from "@/lib/gameLayout";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import TeamLogo from "../TeamLogo";
import { MUTED_TEXT, PANEL, PANEL_ROWS } from "./panel";

interface ScoringPlayListProps {
  game: Game;
  league: LeagueRuntimeConfig;
  left: GameSide;
  right: GameSide;
  plays: ScoringPlay[];
}

const ScoringPlayList: React.FC<ScoringPlayListProps> = ({
  game,
  league,
  left,
  right,
  plays,
}) => {
  const isBaseball = league.statsProfile === "baseball";
  const scoreOf = (side: GameSide, play: ScoringPlay) =>
    side.statSide === "homeStats" ? play.homeScore : play.awayScore;

  return (
    <ol role="list" className={`${PANEL} ${PANEL_ROWS}`}>
      {plays.map((play) => {
        const scorer = [left, right].find(
          (side) => String(side.team.teamKey.teamId) === play.teamId,
        );
        const hasRunningScore =
          play.homeScore != null && play.awayScore != null;
        // Baseball's generic "Play Result" type adds no signal.
        const type =
          isBaseball && play.scoringType === "Play Result"
            ? undefined
            : play.scoringType;
        const when = league.scoringPlayPeriodLabel(
          play.period,
          play.clock,
          game.shortPeriod ?? game.period,
        );

        return (
          <li key={play.id} className="flex items-start gap-3 p-3">
            <div className="w-6 shrink-0 pt-0.5">
              <TeamLogo logo={scorer?.team.logo} />
            </div>
            <div className="min-w-0 flex-1 break-words">
              <div className={`text-[0.8125em] ${MUTED_TEXT}`}>
                <span className="font-semibold text-foreground">
                  {[play.teamName, type].filter(Boolean).join(" ")}
                </span>
                {when && ` · ${when}`}
              </div>
              <div>{play.displayText}</div>
            </div>
            {hasRunningScore && (
              <div className="shrink-0 tabular-nums">
                {/* The team that scored is in bold. Without one, the teams'
                    names say whose score is whose. */}
                <span className={scorer ? "sr-only" : MUTED_TEXT}>
                  {left.team.abbreviation} {scoreOf(left, play)},{" "}
                  {right.team.abbreviation} {scoreOf(right, play)}
                </span>
                {scorer && (
                  <span aria-hidden="true" className={MUTED_TEXT}>
                    {[left, right].map((side, index) => (
                      <span key={side.statSide}>
                        {index > 0 && " - "}
                        <span
                          className={
                            side === scorer ? "font-bold text-foreground" : ""
                          }
                        >
                          {scoreOf(side, play)}
                        </span>
                      </span>
                    ))}
                  </span>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default ScoringPlayList;
