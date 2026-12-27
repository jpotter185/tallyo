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
import ScorigamiChance from "./ScorigamiChance";
import { dateFormatter } from "@/lib/format/dateFormatter";
import {
  isScheduledGame,
  shouldShowScheduledOrFinalDate,
} from "@/lib/gameStatus";
import { GameSide, getGameSides } from "@/lib/gameLayout";
import { LeagueRuntimeConfig } from "@/lib/leagues/leagueConfig";

// Turns "kickReturns" into "Kick Returns".
const categoryTitle = (category: string): string =>
  category.charAt(0).toUpperCase() +
  category.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2");

// The names stay put while the numbers scroll, so with very large text they
// wrap rather than cover the numbers.
const nameClass = "block w-max max-w-[45vw] whitespace-normal break-words";

// The team's line under a table's players, with ESPN's totals as they come, since
// what counts differs by league (sacks lower passing yards in the NFL and rushing
// yards in college). A table without them has no line. It draws the line above
// itself, since the last player has none.
const TotalRow: React.FC<{ totals?: string[] }> = ({ totals }) =>
  !!totals?.length && (
    <tfoot>
      <tr className="font-semibold">
        {/* Not "Team", which some college tables list as a player. */}
        <th
          scope="row"
          className="sticky left-0 bg-neutral-300 dark:bg-neutral-700 border-t-2 px-1.5 py-2 text-left"
        >
          Total
        </th>
        {totals.map((value, index) => (
          <td
            key={index}
            className="border-t-2 px-1.5 py-2 text-right tabular-nums"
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
  const { statsToDisplay } = league;
  const [pickedSide, setPickedSide] = useState<GameSide["statSide"] | null>(
    null,
  );
  const isBaseball = league.statsProfile === "baseball";
  const canShowOdds = league.supportsOdds && !!game.gameOdd?.spreadText;
  const renderedStatNames = new Set<string>();

  // Rows with no number for either team are left out.
  const teamStatRows = Array.from(statsToDisplay.entries())
    .map(([key, label]) => ({
      key,
      label,
      left: game.stats?.[left.statSide]?.[key],
      right: game.stats?.[right.statSide]?.[key],
    }))
    .filter((row) => row.left || row.right);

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
      {league.showsScorigamiChance && <ScorigamiChance game={game} />}
      {scoringPlays.length > 0 && (
        <CollapsableSection
          size="small"
          title={`Scoring Plays`}
          isOpen={isScoringPlaysOpen}
          onToggle={toggleScoringPlays}
        />
      )}
      {isScoringPlaysOpen && (
        <div className="border rounded overflow-hidden divide-y break-words">
          {scoringPlays.map((play) => {
            const hasRunningScore =
              play.homeScore != null && play.awayScore != null;
            return (
              <div className="p-2" key={play.id}>
                <div className="text-[0.8125em]">
                  {league.scoringPlayPeriodLabel(
                    play.period,
                    play.clock,
                    game.shortPeriod ?? game.period,
                  )}
                </div>
                <div>
                  {/* Baseball's generic "Play Result" type adds no signal */}
                  {isBaseball && play.scoringType === "Play Result"
                    ? `${play.teamName} - ${play.displayText}`
                    : `${play.teamName} ${play.scoringType} - ${play.displayText}`}
                </div>
                {hasRunningScore && (
                  <div className="font-semibold">
                    {left.team.abbreviation}{" "}
                    {left.statSide === "homeStats"
                      ? play.homeScore
                      : play.awayScore}{" "}
                    -{" "}
                    {right.statSide === "homeStats"
                      ? play.homeScore
                      : play.awayScore}{" "}
                    {right.team.abbreviation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
        <div className="border rounded overflow-hidden divide-y break-words">
          <div className="grid grid-cols-3 text-center divide-x font-semibold">
            <div className="py-1.5">{left.team.abbreviation}</div>
            <div className="py-1.5">Stat</div>
            <div className="py-1.5">{right.team.abbreviation}</div>
          </div>
          {Array.from(leaders.values()).map((leader) => {
            const statName = leader.name;
            if (!statName || renderedStatNames.has(statName)) {
              return null;
            }
            renderedStatNames.add(statName);
            const leftLeader = leaders.get(
              `${statName}-${left.team.teamKey.teamId}`,
            );
            const rightLeader = leaders.get(
              `${statName}-${right.team.teamKey.teamId}`,
            );
            if (!leftLeader && !rightLeader) {
              return null;
            }

            return (
              <div
                key={statName}
                className="grid grid-cols-3 text-center divide-x"
              >
                <div className="px-1 py-2">
                  <div className="font-semibold">
                    {leftLeader?.playerShortName}
                  </div>
                  <div>{leftLeader?.displayValue}</div>
                </div>
                <div className="px-1 py-2">
                  {leftLeader?.displayName || rightLeader?.displayName}
                </div>
                <div className="px-1 py-2">
                  <div className="font-semibold">
                    {rightLeader?.playerShortName}
                  </div>
                  <div>{rightLeader?.displayValue}</div>
                </div>
              </div>
            );
          })}
        </div>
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
            <div className="overflow-hidden rounded border">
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
              className="border rounded overflow-x-auto"
            >
              {/* The cells draw the lines, since shared table borders can come
                  out doubled under the headings in Safari. */}
              <table className="w-full border-separate border-spacing-0 whitespace-nowrap">
                <thead>
                  <tr className="font-semibold">
                    <th className="sticky left-0 bg-neutral-300 dark:bg-neutral-700 border-b px-1.5 py-2 text-left">
                      <span className={nameClass}>
                        {categoryTitle(group.category)}
                      </span>
                    </th>
                    {group.labels.map((label) => (
                      <th
                        key={label}
                        className="border-b px-1.5 py-2 text-right text-[0.8125em]"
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
                        className={`sticky left-0 bg-neutral-300 dark:bg-neutral-700 border-b group-last:border-b-0 px-1.5 py-2 text-left ${
                          player.starter === false ? "pl-4" : ""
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
                          className="border-b group-last:border-b-0 px-1.5 py-2 text-right tabular-nums"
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
      {teamStatRows.length > 0 && (
        <CollapsableSection
          size="small"
          title={`Team Stats`}
          isOpen={isTeamStatsOpen}
          onToggle={toggleTeamStats}
        />
      )}
      {teamStatRows.length > 0 && isTeamStatsOpen && (
        <div className="border rounded overflow-hidden divide-y break-words">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] text-center divide-x font-semibold">
            <div className="py-1.5">{left.team.abbreviation}</div>
            <div className="py-1.5">Team Stats</div>
            <div className="py-1.5">{right.team.abbreviation}</div>
          </div>
          {teamStatRows.map((row) => (
            <div
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] text-center divide-x"
              key={row.key}
            >
              <div className="px-1 py-1.5">{row.left}</div>
              <div className="px-1 py-1.5">{row.label}</div>
              <div className="px-1 py-1.5">{row.right}</div>
            </div>
          ))}
        </div>
      )}
      <br />
      <div className="flex flex-col place-items-center items-center justify-center">
        {game.headline && <div>{game.headline}</div>}
        {canShowOdds && <div>{game.gameOdd?.spreadText}</div>}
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
