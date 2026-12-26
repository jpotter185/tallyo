import assert from "node:assert/strict";
import { test } from "node:test";
import { teamTotals } from "@/lib/playerTotals";

// The team's line as an object, from a table with one row of values per player.
function totalsOf(category: string, labels: string[], rows: string[][]) {
  const totals = teamTotals({
    teamId: 1,
    category,
    labels,
    players: rows.map((stats, index) => ({
      playerId: String(index),
      playerName: `Player ${index}`,
      stats,
    })),
  });
  return (
    totals &&
    Object.fromEntries(labels.map((label, index) => [label, totals[index]]))
  );
}

const NFL_PASSING = ["C/ATT", "YDS", "AVG", "TD", "INT", "SACKS", "QBR", "RTG"];

// Expected values here are ESPN's own totals for the same game.
test("NFL passing yards are net of sacks", () => {
  // Packers at Bears, December 2026: two passers.
  assert.deepEqual(
    totalsOf("passing", NFL_PASSING, [
      ["21/37", "270", "7.3", "2", "2", "2-15", "67.2", "75.3"],
      ["1/1", "9", "9.0", "0", "0", "0-0", "0.9", "104.2"],
    ]),
    {
      "C/ATT": "22/38",
      YDS: "264",
      AVG: "7.3",
      TD: "2",
      INT: "2",
      SACKS: "2-15",
      QBR: null,
      RTG: "76.5",
    },
  );
});

test("one passer's rating and average are the team's", () => {
  const cowboys = totalsOf("passing", NFL_PASSING, [
    ["15/25", "181", "7.2", "0", "0", "3-20", "80.9", "82.2"],
  ]);
  assert.equal(cowboys?.YDS, "161");
  // Exactly 82.25, which ESPN rounds down.
  assert.equal(cowboys?.RTG, "82.2");

  // 199 yards on 20 passes is 9.95.
  const patriots = totalsOf("passing", NFL_PASSING, [
    ["16/20", "199", "10.0", "2", "0", "3-17", "74.9", "141.5"],
  ]);
  assert.equal(patriots?.AVG, "10.0");
});

test("college passing yards have no sacks to take off", () => {
  // Arizona State at Washington, October 2026.
  assert.deepEqual(
    totalsOf(
      "passing",
      ["C/ATT", "YDS", "AVG", "TD", "INT", "QBR"],
      [
        ["12/24", "119", "5.0", "1", "0", "54.6"],
        ["2/4", "14", "3.5", "0", "1", "12.1"],
      ],
    ),
    {
      "C/ATT": "14/28",
      YDS: "133",
      AVG: "4.8",
      TD: "1",
      INT: "1",
      QBR: null,
    },
  );
});

test("rushing and receiving add up the players", () => {
  assert.deepEqual(
    totalsOf(
      "rushing",
      ["CAR", "YDS", "AVG", "TD", "LONG"],
      [
        ["10", "31", "3.1", "1", "14"],
        ["9", "18", "2.0", "1", "13"],
        ["5", "11", "2.2", "0", "5"],
        ["2", "7", "3.5", "1", "6"],
        ["2", "7", "3.5", "0", "7"],
        ["1", "-5", "-5.0", "0", "0"],
        ["5", "-6", "-1.2", "0", "0"],
      ],
    ),
    { CAR: "34", YDS: "63", AVG: "1.9", TD: "3", LONG: "14" },
  );
  assert.deepEqual(
    totalsOf(
      "receiving",
      ["REC", "YDS", "AVG", "TD", "LONG", "TGTS"],
      [
        ["6", "105", "17.5", "1", "25", "8"],
        ["0", "0", "0.0", "0", "0", "2"],
      ],
    ),
    { REC: "6", YDS: "105", AVG: "17.5", TD: "1", LONG: "25", TGTS: "10" },
  );
});

test("an average just under zero is 0.0", () => {
  const totals = totalsOf(
    "rushing",
    ["CAR", "YDS", "AVG"],
    [
      ["12", "10", "0.8"],
      ["10", "-11", "-1.1"],
    ],
  );
  assert.equal(totals?.YDS, "-1");
  assert.equal(totals?.AVG, "0.0");
});

test("half sacks add up", () => {
  const totals = totalsOf(
    "defensive",
    ["TOT", "SOLO", "SACKS", "TFL", "PD", "QB HUR", "TD"],
    [
      ["11", "7", "1", "1", "0", "0", "0"],
      ["11", "4", "0.5", "2.5", "0", "0", "0"],
      ["1", "0", "0.5", "0.5", "0", "0", "0"],
      ["6", "4", "0", "0.5", "1", "0", "0"],
    ],
  );
  assert.equal(totals?.SACKS, "2");
  assert.equal(totals?.TFL, "4.5");
});

test("kicking adds up the kicks and works out the percentage", () => {
  const labels = ["FG", "PCT", "LONG", "XP", "PTS"];
  assert.deepEqual(
    totalsOf("kicking", labels, [
      ["1/2", "50.0", "44", "3/3", "6"],
      ["1/1", "100.0", "29", "0/1", "3"],
    ]),
    { FG: "2/3", PCT: "66.7", LONG: "44", XP: "3/4", PTS: "9" },
  );
  assert.equal(
    totalsOf("kicking", labels, [["0/0", "0.0", "0", "3/3", "3"]])?.PCT,
    "0.0",
  );
});

test("innings add up in thirds, and season averages stay blank", () => {
  const labels = ["IP", "H", "PC-ST", "ERA", "PC"];
  assert.deepEqual(
    totalsOf("pitching", labels, [
      ["3.0", "10", "75-49", "6.70", "75"],
      ["2.1", "3", "46-30", "5.85", "46"],
      ["2.2", "1", "40-21", "6.33", "40"],
      ["1.0", "0", "15-9", "3.65", "15"],
    ]),
    { IP: "9.0", H: "14", "PC-ST": "176-109", ERA: null, PC: "176" },
  );
});

test("tables that don't make a team total have none", () => {
  // A baseball lineup before the game, with season stats.
  assert.equal(
    totalsOf("batting", ["AVG", "HR", "RBI"], [[".281", "20", "64"]]),
    null,
  );
  assert.equal(totalsOf("goalies", ["SV"], [["31"]]), null);
  assert.equal(totalsOf("rushing", ["CAR", "YDS"], []), null);
});

test("a value that isn't a number leaves its total blank", () => {
  assert.deepEqual(
    totalsOf(
      "rushing",
      ["CAR", "YDS", "AVG", "TD", "NEW"],
      [
        ["10", "31", "3.1", "1", "4"],
        ["9", "--", "2.0", "", "5"],
      ],
    ),
    { CAR: "19", YDS: null, AVG: null, TD: null, NEW: null },
  );
});
