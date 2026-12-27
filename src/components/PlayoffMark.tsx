import { StandingsTeam } from "@/types/api-contract";

type PlayoffStatus = NonNullable<StandingsTeam["playoffStatus"]>;

// The words and the fill tell the two apart without the color.
const MARKS: Record<
  PlayoffStatus,
  { label: string; meaning: string; className: string }
> = {
  CLINCHED: {
    label: "In",
    meaning: "made the playoffs",
    className:
      "border-green-800 bg-green-800 text-white dark:border-green-300 dark:bg-green-300 dark:text-black",
  },
  ELIMINATED: {
    label: "Out",
    meaning: "eliminated",
    className: "border-gray-500",
  },
};

const STATUSES = Object.keys(MARKS) as PlayoffStatus[];

const Mark: React.FC<{ status: PlayoffStatus }> = ({ status }) => (
  <span
    aria-hidden="true"
    className={`rounded-sm border px-1 text-[0.6875em] leading-[1.2] font-bold ${MARKS[status].className}`}
  >
    {MARKS[status].label}
  </span>
);

interface PlayoffMarkProps {
  team: StandingsTeam;
}

// Whether a team has made the playoffs or can't anymore, from ESPN. It shows
// nothing for a team still in the race, or in a league where ESPN doesn't say.
const PlayoffMark: React.FC<PlayoffMarkProps> = ({ team }) => {
  // A status added to the backend later has no mark yet.
  if (!team.playoffStatus || !MARKS[team.playoffStatus]) {
    return null;
  }
  const text = team.playoffStatusText || MARKS[team.playoffStatus].meaning;
  return (
    <span title={text} className="flex">
      <Mark status={team.playoffStatus} />
      <span className="sr-only">, {text}</span>
    </span>
  );
};

interface PlayoffKeyProps {
  teams: StandingsTeam[];
}

// Says what the marks mean, once there are any.
export const PlayoffKey: React.FC<PlayoffKeyProps> = ({ teams }) => {
  const shown = STATUSES.filter((status) =>
    teams.some(({ playoffStatus }) => playoffStatus === status),
  );
  if (shown.length === 0) {
    return null;
  }
  return (
    // Screen readers hear the meaning beside each team instead.
    <div
      aria-hidden="true"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 pt-1"
    >
      {shown.map((status) => (
        <span key={status} className="flex items-center gap-1.5">
          <Mark status={status} />
          <span className="text-[0.8125em]">{MARKS[status].meaning}</span>
        </span>
      ))}
    </div>
  );
};

export default PlayoffMark;
