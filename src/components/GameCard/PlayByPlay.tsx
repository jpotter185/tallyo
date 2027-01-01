import { useState } from "react";
import useSWR from "swr";
import { ChevronDown } from "lucide-react";
import { gamePlaysUrl } from "@/lib/api/client";
import { fetcher } from "@/lib/api/fetcher";
import { shouldPollGameStats } from "@/lib/gameStatus";
import { GameSide } from "@/lib/gameLayout";
import {
  driveStart,
  groupName,
  inOrder,
  scoreAfter,
  shownPeriod,
} from "@/lib/playByPlay";
import {
  Game,
  Play,
  PlayByPlay as Plays,
  PlayGroup,
  PlayPeriod,
} from "@/types/api-contract";
import SegmentedControl from "../SegmentedControl";
import TeamLogo from "../TeamLogo";
import { useReloadWhenFinal } from "../hooks/useReloadWhenFinal";
import { MUTED_TEXT, PANEL, PANEL_BACKGROUND, PANEL_ROWS } from "./panel";

interface PlayByPlayProps {
  game: Game;
  left: GameSide;
  right: GameSide;
}

type Sides = Pick<PlayByPlayProps, "left" | "right">;

const REFRESH_MS = 10 * 1000;
const SMALL_TEXT = `text-[0.8125em] ${MUTED_TEXT}`;

const Score: React.FC<Sides & { play: Play }> = ({ left, right, play }) => {
  const scoreOf = (side: GameSide) =>
    side.statSide === "homeStats" ? play.homeScore : play.awayScore;
  return (
    <span className="shrink-0 font-semibold tabular-nums">
      <span className="sr-only">
        {left.team.abbreviation} {scoreOf(left)}, {right.team.abbreviation}{" "}
        {scoreOf(right)}
      </span>
      <span aria-hidden="true">
        {scoreOf(left)} - {scoreOf(right)}
      </span>
    </span>
  );
};

interface PlayListProps extends Sides {
  plays: Play[];
  period: PlayPeriod;
  periods: PlayPeriod[];
}

const PlayList: React.FC<PlayListProps> = ({
  plays,
  period,
  periods,
  left,
  right,
}) => {
  const hasTeams = plays.some((play) => play.teamId);
  return (
    <ol role="list" className={PANEL_ROWS}>
      {plays.map((play) => {
        const team = [left, right].find(
          (side) => String(side.team.teamKey.teamId) === play.teamId,
        )?.team;
        // A drive can run over from or into another quarter.
        const otherPeriod =
          play.period !== period.number &&
          periods.find(({ number }) => number === play.period)?.label;
        const when = [otherPeriod, play.clock, play.situation]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={play.id} className="flex items-start gap-3 px-3 py-2">
            {hasTeams && (
              <div className="w-6 shrink-0 pt-0.5">
                {team && <TeamLogo logo={team.logo} />}
              </div>
            )}
            <div className="min-w-0 flex-1 break-words">
              {when && <div className={SMALL_TEXT}>{when}</div>}
              <div className={play.scoringPlay ? "font-semibold" : ""}>
                {team && <span className="sr-only">{team.abbreviation} </span>}
                {play.text}
              </div>
            </div>
            {play.scoringPlay &&
              play.homeScore != null &&
              play.awayScore != null && (
                <Score left={left} right={right} play={play} />
              )}
          </li>
        );
      })}
    </ol>
  );
};

// A game's plays by period. It's only on the page while its section is open, so
// nothing is loaded before that.
const PlayByPlay: React.FC<PlayByPlayProps> = ({ game, left, right }) => {
  const isLive = shouldPollGameStats(game.gameStatus);
  const {
    data: plays,
    error,
    isValidating,
    mutate: reload,
  } = useSWR<Plays>(
    gamePlaysUrl(game.id),
    fetcher,
    isLive
      ? {
          refreshInterval: REFRESH_MS,
          // SWR stops refreshing after an error and waits longer with each one.
          onErrorRetry: (_error, _key, _config, revalidate, options) => {
            setTimeout(() => void revalidate(options), REFRESH_MS);
          },
        }
      : undefined,
  );
  useReloadWhenFinal(game.gameStatus, true, reload);

  // A live game starts at its latest play and a finished one at its first. It
  // doesn't turn around under someone who is reading when the game ends.
  const [newestFirst] = useState(isLive);
  const [pickedPeriod, setPickedPeriod] = useState<number | null>(null);
  // The drives and half innings that were opened or closed.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // The drive being played opens by itself, and stays open when the next one
  // starts, since someone can still be reading it.
  const currentId = newestFirst && plays?.periods.at(-1)?.groups.at(-1)?.id;
  if (currentId && !(currentId in toggled)) {
    setToggled({ ...toggled, [currentId]: true });
  }

  const period = plays && shownPeriod(plays, pickedPeriod, newestFirst);
  if (!plays || !period) {
    return (
      <div className={`${PANEL} p-3`}>
        <p role="status">
          {plays
            ? isLive
              ? "No plays yet."
              : "ESPN has no play by play for this game."
            : error
              ? "The plays couldn't be loaded."
              : "Loading plays..."}
        </p>
        {!plays && error && (
          <button
            type="button"
            aria-disabled={isValidating}
            onClick={() => void (isValidating || reload())}
            className="block min-h-11 cursor-pointer touch-manipulation font-medium text-blue-800 hover:underline aria-disabled:opacity-50 dark:text-blue-300"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  const listProps = { period, periods: plays.periods, left, right };
  const teamOf = (group: PlayGroup) =>
    [left, right].find(
      (side) => String(side.team.teamKey.teamId) === group.teamId,
    )?.team;

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p role="status" className={`px-2 ${SMALL_TEXT}`}>
          The plays couldn&apos;t be refreshed, so these may be old.
        </p>
      )}
      {plays.periods.length > 1 && (
        <div className={`overflow-x-auto rounded-xl ${PANEL_BACKGROUND}`}>
          <SegmentedControl
            label="Period"
            options={plays.periods.map(({ number, label }) => ({
              value: String(number),
              label,
            }))}
            value={String(period.number)}
            onChange={(number) => setPickedPeriod(Number(number))}
          />
        </div>
      )}
      {inOrder(period.groups, newestFirst).map((group) => {
        const list = (
          <PlayList plays={inOrder(group.plays, newestFirst)} {...listProps} />
        );
        // Hockey and soccer have one list for the whole period.
        if (!group.description) {
          return (
            <div key={group.id} className={PANEL}>
              {list}
            </div>
          );
        }
        const isOpen = toggled[group.id] ?? !!group.title;
        const score = scoreAfter(group);
        const start = group.title
          ? ""
          : driveStart(plays, group, period.number);
        return (
          <div key={group.id} className={PANEL}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() =>
                setToggled((groups) => ({ ...groups, [group.id]: !isOpen }))
              }
              className="flex w-full cursor-pointer touch-manipulation items-center gap-3 p-3 text-left focus-visible:-outline-offset-2"
            >
              <span className="w-6 shrink-0">
                <TeamLogo logo={teamOf(group)?.logo} />
              </span>
              <span className="min-w-0 flex-1 break-words">
                <span className={group.scored ? "font-bold" : "font-semibold"}>
                  <span className="sr-only">{group.teamName} </span>
                  {groupName(plays, group, isLive)}
                </span>
                <span className="block">{group.description}</span>
                {start && (
                  <span className={`block ${SMALL_TEXT}`}>{start}</span>
                )}
              </span>
              {group.scored && score && (
                <Score left={left} right={right} play={score} />
              )}
              <ChevronDown
                aria-hidden="true"
                className={`h-5 w-5 shrink-0 transition-transform duration-300 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-neutral-200 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900">
                {list}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default PlayByPlay;
