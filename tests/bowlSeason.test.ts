import assert from "node:assert/strict";
import { test } from "node:test";
import { getOpeningDay, listGameDays } from "@/lib/gameDays";
import { groupByRound } from "@/lib/gameGroups";
import { getLeagueConfigById } from "@/lib/leagues/leagueConfig";
import { getAdjacentWeeks } from "@/lib/seasonWeeks";
import { sampleGamesInWeek } from "@/lib/sampleData/schedule";
import { Game } from "@/types/api-contract";

// `npm test` sets the time zone to New York, so days here are Eastern ones.
const cfb = getLeagueConfigById("cfb")!;
const rounds = cfb.playoffRounds;

function game(isoDate: string, gameStatus: string, headline?: string): Game {
  const team = {
    teamKey: { teamId: 1, league: "cfb" },
    id: "1",
    name: "TBD",
    abbreviation: "TBD",
    logo: "",
    location: "",
  };
  return {
    id: isoDate,
    league: "cfb",
    homeTeam: team,
    awayTeam: team,
    isoDate,
    date: isoDate,
    gameStatus,
    headline,
  };
}

const final = (isoDate: string, headline?: string) =>
  game(isoDate, "STATUS_FINAL", headline);
const scheduled = (isoDate: string, headline?: string) =>
  game(isoDate, "STATUS_SCHEDULED", headline);

const titles = (games: Game[]) =>
  groupByRound(games, rounds).map(({ title }) => title);

test("an evening kickoff belongs to the viewer's day, not the UTC one", () => {
  assert.deepEqual(
    listGameDays([
      final("2026-12-27T00:30:00Z"),
      final("2026-12-26T17:00:00Z"),
      final("2026-12-22T17:00:00Z"),
    ]),
    ["2026-12-22", "2026-12-26"],
  );
});

test("the bowls open on today when it has games", () => {
  const games = [
    final("2026-12-24T19:00:00Z"),
    final("2026-12-26T17:00:00Z"),
    scheduled("2100-12-28T19:00:00Z"),
  ];
  const now = Date.parse("2026-12-26T23:00:00Z");
  assert.equal(getOpeningDay(games, now), "2026-12-26");
});

test("on a day off the bowls open on the closest day with games", () => {
  const games = [final("2026-12-26T17:00:00Z"), final("2026-12-28T19:00:00Z")];
  const now = Date.parse("2026-12-27T15:00:00Z");
  assert.equal(getOpeningDay(games, now), "2026-12-28");
});

test("a game still going after midnight keeps the page on its day", () => {
  const games = [
    game("2026-12-31T02:30:00Z", "STATUS_IN_PROGRESS"),
    final("2026-12-31T17:00:00Z"),
  ];
  const now = Date.parse("2026-12-31T05:30:00Z");
  assert.equal(getOpeningDay(games, now), "2026-12-30");
});

test("a game stuck without a result doesn't hold the page on its day", () => {
  const games = [
    game("2026-12-15T22:30:00Z", "STATUS_SUSPENDED"),
    final("2026-12-26T17:00:00Z"),
  ];
  const now = Date.parse("2026-12-26T23:00:00Z");
  assert.equal(getOpeningDay(games, now), "2026-12-26");
});

test("without games there is no day to open on", () => {
  assert.equal(getOpeningDay([]), undefined);
});

test("rounds are found in every wording ESPN has used", () => {
  // Copied from ESPN's scoreboard for the 2015 to 2026 seasons.
  const headlines = {
    "First round": [
      "College Football Playoff First Round Game",
      "College Football Playoff First Round Presented by Allstate",
    ],
    Quarterfinals: [
      "College Football Playoff Quarterfinal at the Vrbo Fiesta Bowl",
    ],
    Semifinals: [
      "Capital One Orange Bowl - CFP Semifinal",
      "Rose Bowl Game Presented by Northwestern Mutual - CFB Semifinal",
      "CFP Semifinal at the Rose Bowl Game Pres. by Prudential",
      "College Football Playoff Semifinal at the Allstate Sugar Bowl",
    ],
    "National championship": [
      "CFP NATIONAL CHAMPIONSHIP GAME PRES. BY AT&T",
      "CFP National Championship pres. by AT&T",
      "College Football Playoff National Championship Presented by AT&T",
    ],
  };
  for (const [round, wordings] of Object.entries(headlines)) {
    for (const headline of wordings) {
      const games = [final("2026-01-01T17:00:00Z", headline)];
      assert.deepEqual(titles(games), [round], headline);
    }
  }
});

test("other bowls and the FCS championship stay out of the playoff", () => {
  const others = [
    "FCS Championship",
    "FCS Championship - Semifinals",
    "Duke's Mayo Bowl",
    undefined,
  ].map((headline) => final("2026-01-01T17:00:00Z", headline));
  assert.deepEqual(titles(others), []);
});

test("the round being played comes first and finished rounds last", () => {
  const cfp = "College Football Playoff";
  const first = final("2026-12-19T17:00:00Z", `${cfp} First Round Game`);
  const quarter = (day: string, isOver: boolean) =>
    (isOver ? final : scheduled)(day, `${cfp} Quarterfinal at the Rose Bowl`);
  const semi = scheduled("2100-01-15T00:30:00Z", `${cfp} Semifinal at a Bowl`);

  assert.deepEqual(
    titles([
      semi,
      quarter("2100-01-01T17:00:00Z", false),
      quarter("2026-12-31T00:30:00Z", true),
      first,
    ]),
    ["Quarterfinals", "Semifinals", "First round"],
  );
  assert.deepEqual(
    titles([semi, quarter("2026-12-31T00:30:00Z", true), first]),
    ["Semifinals", "Quarterfinals", "First round"],
  );
  // Nothing left to play.
  assert.deepEqual(titles([quarter("2026-12-31T00:30:00Z", true), first]), [
    "First round",
    "Quarterfinals",
  ]);
});

test("only college football's postseason is browsed by day", () => {
  assert.deepEqual([...cfb.seasonTypesByDay], ["3"]);
  assert.equal(getLeagueConfigById("nfl")!.seasonTypesByDay.size, 0);
});

test("the week before the bowls is the last of the regular season", () => {
  assert.deepEqual(
    getAdjacentWeeks(cfb, { year: "2026", seasonType: "3", week: "1" }),
    {
      previous: { year: "2026", seasonType: "2", week: "16" },
      next: undefined,
    },
  );
});

test("the preview's bowl season has a day, a playoff and unique games", () => {
  // Late evening and just after midnight are when days are easiest to mix up.
  for (const time of ["17:00", "04:30", "05:30"]) {
    const now = new Date(`2026-12-27T${time}:00Z`);
    for (const year of [2025, 2026]) {
      const games = sampleGamesInWeek(
        "cfb",
        { year, seasonType: 3, week: 1 },
        now,
        "America/New_York",
      );
      assert.equal(new Set(games.map(({ id }) => id)).size, games.length);
      assert.ok(listGameDays(games).length > 10);
      assert.equal(groupByRound(games, rounds).length, 4);
      const statuses = new Set(games.map(({ gameStatus }) => gameStatus));
      assert.equal(statuses.has("STATUS_IN_PROGRESS"), year === 2026);
      assert.equal(statuses.has("STATUS_SCHEDULED"), year === 2026);
    }
  }
});
