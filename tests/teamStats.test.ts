import assert from "node:assert/strict";
import { test } from "node:test";
import {
  StatScale,
  baseballStatsToDisplay,
  basketballStatsToDisplay,
  footballStatsToDisplay,
  hockeyStatsToDisplay,
  soccerStatsToDisplay,
} from "@/lib/leagues/statDisplayMaps";
import { toTeamStatRows } from "@/lib/teamStats";

function compare(left?: string, right?: string, scale?: StatScale) {
  const stat = { key: "stat", label: "Stat", scale };
  return toTeamStatRows([stat], { stat: left }, { stat: right })[0];
}

const percent = (share: number | null) =>
  share === null ? null : Math.round(share * 100);

test("the bar splits by what each kind of stat measures", () => {
  // Titans at Raiders, December 27, 2026, as ESPN had it.
  assert.equal(percent(compare("269", "372").leftShare), 42);
  assert.equal(percent(compare("24:20", "32:55", "clock").leftShare), 43);
  assert.equal(percent(compare("1-5", "4-35", "yards").leftShare), 13);
  assert.equal(percent(compare(".156", ".242").leftShare), 39);
});

test("made-attempted compares how often it worked", () => {
  const thirdDown = compare("6-14", "4-13", "rate");
  assert.equal(thirdDown.left, "6/14");
  assert.equal(thirdDown.right, "4/13");
  assert.equal(percent(thirdDown.leftShare), 58);
  // One for one beats one for three.
  assert.equal(percent(compare("1-1", "1-3", "rate").leftShare), 75);
  assert.equal(compare("0-2", "1-1", "rate").leftShare, 0);
  assert.equal(compare("0-0", "1-2", "rate").leftShare, 0);
});

test("there is nothing to compare when both are zero or one is missing", () => {
  assert.equal(compare("0", "0").leftShare, null);
  assert.equal(compare("0-0", "0-0", "rate").leftShare, null);
  assert.equal(compare("0-0", "0-2", "rate").leftShare, null);
  assert.equal(compare("0:00", "0:00", "clock").leftShare, null);
  assert.equal(compare("12", undefined).leftShare, null);
  assert.equal(compare("--", "3").leftShare, null);
  assert.equal(compare(undefined, undefined), undefined);
});

test("a team with yards below zero has no part of the bar", () => {
  const rushing = compare("-4", "112");
  assert.equal(rushing.left, "-4");
  assert.equal(rushing.leftShare, 0);
});

test("a power play shows its goals and chances together", () => {
  const rows = toTeamStatRows(
    hockeyStatsToDisplay,
    {
      powerPlayGoals: "0",
      powerPlayOpportunities: "0",
      faceoffPercent: "38.5",
    },
    {
      powerPlayGoals: "1",
      powerPlayOpportunities: "2",
      faceoffPercent: "61.5",
    },
  );
  assert.deepEqual(
    rows.map(({ label, left, right }) => [label, left, right]),
    [
      ["Power Play", "0/0", "1/2"],
      ["Faceoffs Won", "38.5%", "61.5%"],
    ],
  );
  assert.equal(rows[0].leftShare, 0);
});

test("each sport's main stats stay a short list, before the others", () => {
  for (const stats of [
    footballStatsToDisplay,
    hockeyStatsToDisplay,
    baseballStatsToDisplay,
    basketballStatsToDisplay,
    soccerStatsToDisplay,
  ]) {
    const mainCount = stats.filter(({ isMain }) => isMain).length;
    assert.ok(mainCount >= 8 && mainCount <= 10);
    assert.ok(stats.slice(0, mainCount).every(({ isMain }) => isMain));
  }
});
