import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LiveScore,
  parseGameClock,
  scoreKey,
  scorigamiChance,
} from "@/lib/scorigami/chance";
import {
  addFinalScores,
  isTryPending,
  liveScoreOf,
  scorigamiOf,
} from "@/lib/scorigami/games";
import {
  NEWER_SCORES,
  OLDER_SCORES,
} from "@/lib/scorigami/pastScores.generated";
import { Game, Team } from "@/types/api-contract";

const past = new Set([
  ...Object.entries(OLDER_SCORES).flatMap(([loser, winners]) =>
    winners.split(" ").map((winner) => `${winner}-${loser}`),
  ),
  ...Object.keys(NEWER_SCORES),
]);
const isNew = (one: number, other: number) => !past.has(scoreKey(one, other));
const regulation = (
  away: number,
  home: number,
  secondsLeft: number,
): LiveScore => ({
  away,
  home,
  secondsLeft,
  isOvertime: false,
  isPlayoff: false,
});
const chance = (away: number, home: number, secondsLeft: number) =>
  scorigamiChance(regulation(away, home, secondsLeft), isNew);

const team = (abbreviation: string): Team => ({
  teamKey: { teamId: 1, league: "nfl" },
  id: "1",
  name: "",
  abbreviation,
  logo: "",
  location: "",
});
const game = (fields: Partial<Game>): Game => ({
  id: "1",
  league: "nfl",
  awayTeam: team("TEN"),
  homeTeam: team("LV"),
  isoDate: "2026-12-27T21:05:00Z",
  date: "2026-12-27T21:05:00Z",
  awayScore: "17",
  homeScore: "20",
  gameStatus: "STATUS_FINAL",
  shortPeriod: "Final",
  ...fields,
});

test("the stored scores are every one through the 2025 season", () => {
  assert.equal(past.size, 1095);
  assert.ok(past.has("20-17") && past.has("73-0") && past.has("70-20"));
  // New in the 2026 season.
  assert.ok(!past.has("41-18"));
});

test("reads every live clock ESPN sends, and nothing else", () => {
  const read = (text?: string) => {
    const clock = parseGameClock(text);
    return clock && [clock.isOvertime, clock.secondsLeft];
  };
  assert.deepEqual(read("15:00 - 1st"), [false, 3600]);
  assert.deepEqual(read("8:42 - 3rd"), [false, 1422]);
  assert.deepEqual(read("Halftime"), [false, 1800]);
  assert.deepEqual(read("End of 1st"), [false, 2700]);
  assert.deepEqual(read("End of 4th"), [false, 0]);
  assert.deepEqual(read("0:10 - OT"), [true, 10]);
  assert.deepEqual(read("15:00 - 2OT"), [true, 900]);
  for (const text of [undefined, "", "Final", "Final/OT", "Delayed"]) {
    assert.equal(read(text), null, text);
  }
});

test("the score as it stands decides once time is up", () => {
  assert.equal(chance(41, 18, 0), 1);
  assert.equal(chance(20, 17, 0), 0);
});

test("the chance follows how close a new score is", () => {
  const kickoff = chance(0, 0, 3600);
  assert.ok(kickoff > 0.02 && kickoff < 0.045, `kickoff ${kickoff}`);
  assert.ok(chance(41, 18, 60) > 0.9);
  assert.ok(chance(20, 17, 60) < 0.01);
  // Four points is a score that ended a game once, in 1923.
  assert.ok(chance(4, 0, 3000) > kickoff);
  assert.equal(chance(24, 13, 1000), chance(13, 24, 1000));
});

test("the chances of every final score add up to 1", () => {
  const all = scorigamiChance(regulation(10, 7, 1500), () => true);
  assert.ok(Math.abs(all - 1) < 1e-9);
});

test("overtime ends on a field goal, a touchdown or, outside the playoffs, a tie", () => {
  const overtime = (fields: Partial<LiveScore>, score: string) =>
    scorigamiChance(
      { ...regulation(20, 20, 600), isOvertime: true, ...fields },
      (one, other) => scoreKey(one, other) === score,
    );
  assert.ok(overtime({}, "23-20") > 0.4);
  assert.ok(overtime({}, "20-20") > 0);
  assert.ok(overtime({ secondsLeft: 5 }, "20-20") > 0.9);
  assert.equal(overtime({ isPlayoff: true, secondsLeft: 5 }, "20-20"), 0);
  assert.ok(overtime({ away: 23, secondsLeft: 5 }, "23-20") > 0.9);
  const after = (away: number) =>
    scorigamiChance(
      { ...regulation(away, 20, 300), isOvertime: true },
      () => true,
    );
  for (const away of [20, 23, 26, 27]) {
    assert.ok(Math.abs(after(away) - 1) < 1e-9, `${away}-20`);
  }
});

test("only finished games that count add to the past scores", () => {
  const live = { gameStatus: "STATUS_IN_PROGRESS" };
  assert.deepEqual(
    addFinalScores({ "20-17": "" }, [
      // The later of two games with a score comes first here.
      game({ id: "3", awayScore: "41", isoDate: "2026-12-27T21:25:00Z" }),
      game({ id: "2", awayScore: "41", isoDate: "2026-12-27T18:00:00Z" }),
      game({ id: "4" }),
      game({ ...live, awayScore: "4" }),
      game({ awayScore: undefined }),
      game({ awayTeam: team("NFC"), homeTeam: team("AFC"), awayScore: "66" }),
      game({ isoDate: "2026-08-15T23:00:00Z", awayScore: "1" }),
    ]),
    { "20-17": "", "41-20": "2" },
  );
});

test("a finished game is a scorigami only when it had the score first", () => {
  const first = { "20-17": "", "41-20": "2" };
  const final = (fields: Partial<Game>) => scorigamiOf(game(fields), first);
  assert.equal(final({ id: "2", awayScore: "41" }), "41-20");
  assert.equal(final({ id: "3", awayScore: "41" }), null);
  assert.equal(final({ id: "1" }), null);
  // Just ended, so its score isn't in the list yet.
  assert.equal(final({ awayScore: "4" }), "20-4");
  assert.equal(final({ awayScore: "4", gameStatus: "STATUS_HALFTIME" }), null);
  // The preseason ran until September 4 in UTC in 2015, and the regular season
  // has started as early as the 5th, in 2025.
  const on = (isoDate: string) => final({ awayScore: "4", isoDate });
  assert.equal(on("2026-08-15T23:00:00Z"), null);
  assert.equal(on("2015-09-04T02:00:00Z"), null);
  assert.equal(on("2025-09-05T00:20:00Z"), "20-4");
});

test("a chance needs a live game that counts, with a clock", () => {
  const live = { gameStatus: "STATUS_IN_PROGRESS", shortPeriod: "2:00 - 4th" };
  assert.deepEqual(liveScoreOf(game(live)), regulation(17, 20, 120));
  assert.equal(
    liveScoreOf(game({ ...live, headline: "AFC Wild Card Playoffs" }))
      ?.isPlayoff,
    true,
  );
  assert.equal(liveScoreOf(game({})), null);
  assert.equal(liveScoreOf(game({ ...live, shortPeriod: "Delayed" })), null);
  assert.equal(
    liveScoreOf(game({ ...live, isoDate: "2026-08-15T23:00:00Z" })),
    null,
  );
});

test("a try is pending from the touchdown until ESPN has the kick", () => {
  const pending = (lastPlay?: string) => isTryPending(game({ lastPlay }));
  // The first two came half a minute apart from a live game.
  assert.ok(
    pending(" (Shotgun) A.Jeanty up the middle for 7 yards, TOUCHDOWN."),
  );
  assert.ok(!pending("(Matt Gay Kick)"));
  assert.ok(
    !pending(
      "A.Estime left guard for 1 yard, TOUCHDOWN. C.Smyth extra point is GOOD, Center-Z.Wood.",
    ),
  );
  assert.ok(
    !pending("TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. ATTEMPT FAILS."),
  );
  assert.ok(!pending("J.Doe for 9 yards, TOUCHDOWN NULLIFIED by Penalty"));
  assert.ok(
    !pending("J.Doe, TOUCHDOWN. The play was REVERSED. J.Doe to LV 1."),
  );
  assert.ok(!pending(undefined));
});
