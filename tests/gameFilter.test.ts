import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALL_GAMES,
  FEATURED,
  TOP_25,
  conferenceOf,
  conferenceWithoutTeams,
  filterGames,
  listConferences,
  listFilterOptions,
  resolveFilter,
} from "@/lib/gameFilter";
import { getLeagueConfigById } from "@/lib/leagues/leagueConfig";
import {
  sampleCurrentGames,
  sampleGamesInWeek,
} from "@/lib/sampleData/schedule";
import { sampleStandings } from "@/lib/sampleData/standings";
import { Game, StandingsGroup, Team } from "@/types/api-contract";

const labels = getLeagueConfigById("cfb")!.conferenceLabels!;
const BIG_TEN = "conference:Big Ten Conference";

const team = (teamId: number, ranking?: string): Team => ({
  teamKey: { teamId, league: "cfb" },
  name: "",
  abbreviation: "",
  logo: "",
  location: "",
  ranking,
});

const game = (id: string, awayTeam: Team, homeTeam: Team): Game => ({
  id,
  league: "cfb",
  awayTeam,
  homeTeam,
  isoDate: "2026-11-14T17:00:00Z",
});

const group = (groupName: string, ...ids: number[]): StandingsGroup => ({
  groupName,
  teams: ids.map((id) => ({
    id: String(id),
    name: "",
    abbreviation: "",
    logo: "",
    location: "",
    stats: {},
  })),
});

const standings = [
  group("American Conference", 2636),
  group("Big Ten Conference", 194, 130),
  group("Southeastern Conference", 61, 333),
];
const conferences = listConferences(standings, labels);
const games = [
  game("ranked-away", team(61, "1"), team(2636)),
  game("ranked-home", team(130), team(194, "14")),
  game("unranked", team(130), team(2636)),
];
const ids = (filter: string) =>
  filterGames(games, filter, conferences).map(({ id }) => id);

test("top 25 keeps a game when either team is ranked", () => {
  assert.deepEqual(ids(TOP_25), ["ranked-away", "ranked-home"]);
});

test("a conference keeps its teams' games against any opponent", () => {
  assert.deepEqual(ids(BIG_TEN), ["ranked-home", "unranked"]);
});

test("all games, or a conference that's gone, keeps every game", () => {
  assert.equal(ids(ALL_GAMES).length, 3);
  assert.equal(ids("conference:Big East Conference").length, 3);
});

test("the menu has short names, with the biggest conferences first", () => {
  assert.deepEqual(
    listFilterOptions(games, conferences).map(({ label }) => label),
    ["All games", "Top 25", "Big Ten", "SEC", "American"],
  );
  assert.deepEqual(
    listConferences(
      [group("Western Athletic Conference"), group("Big Sky Conference")],
      labels,
    ).map(({ label }) => label),
    ["Big Sky", "Western Athletic"],
  );
});

test("a picked conference shows no games until its teams are known", () => {
  const loading = [conferenceWithoutTeams("Big Ten Conference", labels)];
  assert.equal(conferenceOf(BIG_TEN), "Big Ten Conference");
  assert.deepEqual(filterGames(games, BIG_TEN, loading), []);
  assert.deepEqual(listFilterOptions(games, loading).at(-1), {
    value: BIG_TEN,
    label: "Big Ten",
  });
});

test("top 25 isn't offered for a week without rankings", () => {
  const values = (list: Game[]) =>
    listFilterOptions(list, conferences).map(({ value }) => value);
  assert.ok(!values([game("old", team(1), team(2))]).includes(TOP_25));
  assert.ok(values([]).includes(TOP_25));
});

test("featured games are the Top 25's and the big conferences'", () => {
  const { conferenceLabels, featuredConferences } = getLeagueConfigById("cbb")!;
  const all = listConferences(
    [
      group("Atlantic Coast Conference", 150),
      group("Big East Conference", 41),
      group("Ivy League", 43),
      group("Pac-12 Conference", 2250),
    ],
    conferenceLabels!,
    featuredConferences,
  );
  const played = [
    game("big", team(43), team(150)),
    game("ranked", team(2250, "9"), team(43)),
    game("small", team(43), team(2250)),
  ];
  const featured = filterGames(played, FEATURED, all).map(({ id }) => id);
  assert.deepEqual(featured, ["big", "ranked"]);
  assert.deepEqual(
    listFilterOptions(played, all, true).map(({ label }) => label),
    [
      "Top 25 and big conferences",
      "All games",
      "Top 25",
      "ACC",
      "Big East",
      "Ivy League",
      "Pac-12",
    ],
  );
});

test("only basketball has featured games", () => {
  assert.equal(getLeagueConfigById("cfb")!.featuredConferences, undefined);
  const values = listFilterOptions(games, conferences).map(
    ({ value }) => value,
  );
  assert.ok(!values.includes(FEATURED));
});

test("only the college leagues have the filter", () => {
  for (const league of ["nfl", "nhl", "mls", "mlb"]) {
    assert.equal(getLeagueConfigById(league)!.conferenceLabels, undefined);
  }
});

test("a preview day of basketball has featured games and others", () => {
  const { conferenceLabels, featuredConferences } = getLeagueConfigById("cbb")!;
  const now = new Date("2026-12-26T17:00:00Z");
  const day = sampleCurrentGames("cbb", now, "America/New_York");
  const all = listConferences(
    sampleStandings("cbb"),
    conferenceLabels!,
    featuredConferences,
  );
  const count = filterGames(day, FEATURED, all).length;
  assert.ok(count > 0 && count < day.length, String(count));
});

test("a preview Saturday has games for every filter, and leaves some out", () => {
  const week = sampleGamesInWeek(
    "cfb",
    { year: 2026, seasonType: 2, week: 12 },
    new Date("2026-12-26T17:00:00Z"),
    "America/New_York",
  );
  const sampled = listConferences(sampleStandings("cfb"), labels);
  const options = listFilterOptions(week, sampled);
  assert.ok(options.length > 8);
  for (const { value, label } of options.slice(1)) {
    const count = filterGames(week, value, sampled).length;
    assert.ok(count > 0 && count < week.length, `${label}: ${count}`);
  }
});

test("which filter is used, by what was picked and which games there are", () => {
  const cbb = getLeagueConfigById("cbb")!;
  const big = game("big", team(43), team(150));
  const ranked = game("ranked", team(2250, "9"), team(43));
  const small = game("small", team(43), team(2250));
  const all = [
    group("Atlantic Coast Conference", 150),
    group("Ivy League", 43),
    group("Pac-12 Conference", 2250),
  ];
  const IVY = "conference:Ivy League";
  const valueFor = (
    remembered: string | null,
    list: Game[],
    groups: StandingsGroup[] | undefined = all,
    hasError = false,
  ) =>
    resolveFilter(
      remembered,
      list,
      groups,
      hasError,
      cbb.conferenceLabels!,
      cbb.featuredConferences,
    );

  assert.equal(valueFor(null, [big, small]).value, FEATURED);
  // A day with no featured games shows them all, and doesn't offer the filter.
  const quiet = valueFor(null, [small]);
  assert.equal(quiet.value, ALL_GAMES);
  assert.ok(!quiet.options.some(({ value }) => value === FEATURED));
  // What was picked is used, as long as there's something for it.
  assert.equal(valueFor(ALL_GAMES, [big, small]).value, ALL_GAMES);
  assert.equal(valueFor(IVY, [big, small]).value, IVY);
  assert.equal(valueFor(TOP_25, [ranked, small]).value, TOP_25);
  assert.equal(valueFor(TOP_25, [big, small]).value, FEATURED);
  assert.equal(valueFor(TOP_25, [small]).value, ALL_GAMES);
  assert.equal(valueFor("conference:Gone", [big, small]).value, FEATURED);
  // Before the games and the standings are there, nothing flips.
  assert.equal(valueFor(null, []).value, FEATURED);
  const loading = resolveFilter(
    IVY,
    [big],
    undefined,
    false,
    cbb.conferenceLabels!,
    cbb.featuredConferences,
  );
  assert.ok(loading.isLoading);
  assert.equal(loading.value, IVY);
  // Nobody knows the conferences without the standings.
  const failed = resolveFilter(
    null,
    [big],
    undefined,
    true,
    cbb.conferenceLabels!,
    cbb.featuredConferences,
  );
  assert.ok(!failed.isLoading);
  assert.equal(failed.value, ALL_GAMES);
});

test("football shows every game for a filter it doesn't have", () => {
  const valueFor = (remembered: string | null, list: Game[]) =>
    resolveFilter(remembered, list, standings, false, labels).value;
  assert.equal(valueFor(null, games), ALL_GAMES);
  assert.equal(valueFor(BIG_TEN, games), BIG_TEN);
  assert.equal(valueFor(TOP_25, games), TOP_25);
  assert.equal(valueFor(TOP_25, [games[2]]), ALL_GAMES);
  assert.equal(valueFor("conference:Gone", games), ALL_GAMES);
});
