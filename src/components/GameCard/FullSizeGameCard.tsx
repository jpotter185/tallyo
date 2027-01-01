import { useState } from "react";
import Link from "next/link";
import {
  Game,
  PlayerStatGroup,
  ScoringPlay,
  StatLeader,
} from "@/types/api-contract";
import CollapsableSection from "../CollapsableSection";
import SegmentedControl from "../SegmentedControl";
import LiveOdds from "./LiveOdds";
import PlayByPlay from "./PlayByPlay";
import ScoringPlayList from "./ScoringPlayList";
import Scorigami from "./Scorigami";
import StatLeaderList from "./StatLeaderList";
import TeamStatBars from "./TeamStatBars";
import { MUTED_TEXT, PANEL, PANEL_BACKGROUND } from "./panel";
import { dateFormatter } from "@/lib/format/dateFormatter";
import {
  isCalledOffGame,
  isScheduledGame,
  shouldPollGameStats,
  shouldShowScheduledOrFinalDate,
} from "@/lib/gameStatus";
import { GameSide, getGameSides } from "@/lib/gameLayout";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";
import { toTeamStatRows } from "@/lib/teamStats";

// Turns "kickReturns" into "Kick Returns".
const categoryTitle = (category: string): string =>
  category.charAt(0).toUpperCase() +
  category.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2");

// The names stay put while the numbers scroll, so with very large text they
// wrap rather than cover the numbers.
const nameClass = "block w-max max-w-[45vw] whitespace-normal break-words";

// The team's line under a table's players, with ESPN's totals as they come, since
// what counts differs by league (sacks lower passing yards in the NFL and rushing
// yards in college). A table without them has no line. A shade sets it
// off from the players.
const TotalRow: React.FC<{ totals?: string[] }> = ({ totals }) =>
  !!totals?.length && (
    <tfoot>
      <tr className="bg-neutral-100 font-semibold dark:bg-neutral-900">
        {/* Not "Team", which some college tables list as a player. */}
        <th
          scope="row"
          className="sticky left-0 bg-neutral-100 dark:bg-neutral-900 px-3 py-2 text-left"
        >
          Total
        </th>
        {totals.map((value, index) => (
          <td
            key={index}
            className="px-2 py-2 text-right tabular-nums last:pr-3"
          >
            {value}
          </td>
        ))}
      </tr>
    </tfoot>
  );

interface GameProps {
  game: Game;
  leaders: Map<string, StatLeader>;
  scoringPlays: ScoringPlay[];
  isScoringPlaysOpen: boolean;
  toggleScoringPlays: () => void;
  isPlaysOpen: boolean;
  togglePlays: () => void;
  isStatsOpen: boolean;
  toggleStats: () => void;
  isTeamStatsOpen: boolean;
  toggleTeamStats: () => void;
  playerGroups: PlayerStatGroup[];
  isPlayersOpen: boolean;
  togglePlayers: () => void;
  league: LeagueRuntimeConfig;
}

const FullSizeGameCard: React.FC<GameProps> = ({
  game,
  leaders,
  scoringPlays,
  isScoringPlaysOpen,
  toggleScoringPlays,
  isPlaysOpen,
  togglePlays,
  isStatsOpen,
  toggleStats,
  isTeamStatsOpen,
  toggleTeamStats,
  playerGroups,
  isPlayersOpen,
  togglePlayers,
  league,
}) => {
  const { left, right } = getGameSides(game, league.teamOrder);
  const [pickedSide, setPickedSide] = useState<GameSide["statSide"] | null>(
    null,
  );
  // LiveOdds has this line too.
  const canShowPregameLine =
    league.supportsOdds && !!game.gameOdd?.spreadText && !game.gameOdd.live;

  const hasStarted =
    !isScheduledGame(game.gameStatus) && !isCalledOffGame(game.gameStatus);

  const teamStatRows = toTeamStatRows(
    league.statsToDisplay,
    game.stats?.[left.statSide],
    game.stats?.[right.statSide],
  );

  const groupsOf = (side: GameSide) =>
    playerGroups.filter((group) => group.teamId === side.team.teamKey.teamId);
  const playerSides = [left, right].filter((side) => groupsOf(side).length > 0);
  const shownSide =
    playerSides.find((side) => side.statSide === pickedSide) ?? playerSides[0];

  return (
    <div className="reading-text">
      {game.lastPlay && (
        <div className="p-2 flex flex-col place-items-center items-center justify-center">
          Last Play:
          <div>{game.lastPlay}</div>
        </div>
      )}
      {game.lastPlay && game.awayWinPercentage && game.homeWinPercentage && (
        <div>
          {game.awayWinPercentage > game.homeWinPercentage ? (
            <div className="p-2 flex flex-col place-items-center items-center justify-center">
              {game.awayTeam.abbreviation} chance to win:
              <div>
                {(Number(game.awayWinPercentage) * 100).toFixed(1) + "%"}
              </div>
            </div>
          ) : (
            <div className="p-2 flex flex-col place-items-center items-center justify-center">
              {game.homeTeam.abbreviation} chance to win:
              <div>
                {(Number(game.homeWinPercentage) * 100).toFixed(1) + "%"}
              </div>
            </div>
          )}
        </div>
      )}
      {game.gameOdd?.live && (
        <LiveOdds left={left} right={right} odds={game.gameOdd} />
      )}
      {league.showsScorigami && <Scorigami game={game} />}
      {teamStatRows.length > 0 && (
        <CollapsableSection
          size="small"
          title={`Team Stats`}
          isOpen={isTeamStatsOpen}
          onToggle={toggleTeamStats}
        />
      )}
      {teamStatRows.length > 0 && isTeamStatsOpen && (
        <TeamStatBars left={left} right={right} rows={teamStatRows} />
      )}
      {scoringPlays.length > 0 && (
        <CollapsableSection
          size="small"
          title={`Scoring Plays`}
          isOpen={isScoringPlaysOpen}
          onToggle={toggleScoringPlays}
        />
      )}
      {scoringPlays.length > 0 && isScoringPlaysOpen && (
        <ScoringPlayList
          game={game}
          league={league}
          left={left}
          right={right}
          plays={scoringPlays}
        />
      )}
      {hasStarted && (
        <CollapsableSection
          size="small"
          title={`Play by Play`}
          isOpen={isPlaysOpen}
          onToggle={togglePlays}
        />
      )}
      {hasStarted && isPlaysOpen && (
        <PlayByPlay game={game} left={left} right={right} />
      )}
      {leaders.size > 0 && (
        <CollapsableSection
          size="small"
          title={
            isScheduledGame(game.gameStatus) ? "Season Leaders" : "Player Stats"
          }
          isOpen={isStatsOpen}
          onToggle={toggleStats}
        />
      )}
      {leaders.size > 0 && isStatsOpen && (
        <StatLeaderList left={left} right={right} leaders={leaders} />
      )}
      {playerGroups.length > 0 && (
        <CollapsableSection
          size="small"
          // Scheduled games carry the projected lineup with season stats
          title={isScheduledGame(game.gameStatus) ? "Lineups" : "Box Score"}
          isOpen={isPlayersOpen}
          onToggle={togglePlayers}
        />
      )}
      {isPlayersOpen && shownSide && (
        <div className="flex flex-col gap-2">
          {playerSides.length > 1 && (
            <div className={PANEL}>
              <SegmentedControl
                label="Team"
                options={playerSides.map((side) => ({
                  value: side.statSide,
                  label: side.team.abbreviation,
                }))}
                value={shownSide.statSide}
                onChange={setPickedSide}
              />
            </div>
          )}
          {groupsOf(shownSide).map((group) => (
            <div
              key={`${group.teamId}-${group.category}`}
              className={`overflow-x-auto rounded-xl ${PANEL_BACKGROUND}`}
            >
              {/* The cells draw the lines, since shared table borders can come
                  out doubled under the headings in Safari. */}
              <table className="w-full border-separate border-spacing-0 whitespace-nowrap">
                <thead>
                  <tr className="font-semibold">
                    <th
                      className={`sticky left-0 border-b border-neutral-300 px-3 py-2 text-left dark:border-neutral-600 ${PANEL_BACKGROUND}`}
                    >
                      <span className={nameClass}>
                        {categoryTitle(group.category)}
                      </span>
                    </th>
                    {group.labels.map((label) => (
                      <th
                        key={label}
                        className={`border-b border-neutral-300 px-2 py-2 text-right text-[0.75em] font-medium last:pr-3 dark:border-neutral-600 ${MUTED_TEXT}`}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {group.players.map((player) => (
                    <tr key={player.playerId} className="group">
                      <td
                        className={`sticky left-0 border-b border-neutral-200 py-2 pr-3 text-left group-last:border-b-0 dark:border-neutral-700 ${PANEL_BACKGROUND} ${
                          player.starter === false ? "pl-6" : "pl-3"
                        }`}
                      >
                        <span className={nameClass}>
                          {player.playerShortName ?? player.playerName}{" "}
                          <span className="text-[0.8125em] opacity-70">
                            {player.position}
                          </span>
                        </span>
                      </td>
                      {player.stats.map((value, index) => (
                        <td
                          key={index}
                          className="border-b border-neutral-200 dark:border-neutral-700 group-last:border-b-0 px-2 py-2 text-right tabular-nums last:pr-3"
                        >
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <TotalRow totals={group.totals} />
              </table>
            </div>
          ))}
        </div>
      )}
      <br />
      <div className="flex flex-col place-items-center items-center justify-center">
        {game.headline && <div>{game.headline}</div>}
        {canShowPregameLine && (
          <div>
            {shouldPollGameStats(game.gameStatus) && "Before the game: "}
            {game.gameOdd?.spreadText}
          </div>
        )}
        {shouldShowScheduledOrFinalDate(game.gameStatus) && (
          <div>{dateFormatter.format(new Date(game.isoDate))}</div>
        )}
        <div>{game.stadiumName}</div>
        <div>{game.location}</div>
        {game.espnLink && (
          <div>
            <Link
              href={game.espnLink}
              className="inline-flex min-h-11 items-center px-4 font-medium text-blue-800 dark:text-blue-300 hover:underline"
              target="_blank"
            >
              ESPN
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default FullSizeGameCard;
