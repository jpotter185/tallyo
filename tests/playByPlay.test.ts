import assert from "node:assert/strict";
import { test } from "node:test";
import {
  driveStart,
  groupName,
  scoreAfter,
  shownPeriod,
} from "@/lib/playByPlay";
import { PlayByPlay, PlayGroup } from "@/types/api-contract";

const drive = (id: string, group: Partial<PlayGroup> = {}): PlayGroup => ({
  id,
  description: "6 plays, 74 yards, 2:55",
  plays: [{ id: `${id}-1`, text: "Run", scoringPlay: false }],
  ...group,
});
// It began in the 1st quarter and ended in the 2nd, so it's in both.
const spanning = drive("b", {
  result: "Touchdown",
  startPeriod: 1,
  startClock: "2:38",
  startPosition: "BAL 11",
});
const game: PlayByPlay = {
  gameId: "1",
  periods: [
    { number: 1, label: "1st", groups: [drive("a"), spanning] },
    { number: 2, label: "2nd", groups: [spanning, drive("c")] },
  ],
};
const [, second] = game.periods;

test("a live game opens on its latest period and a finished one on its first", () => {
  assert.equal(shownPeriod(game, null, true)?.number, 2);
  assert.equal(shownPeriod(game, null, false)?.number, 1);
  assert.equal(shownPeriod(game, 1, true)?.number, 1);
  // A picked period that ESPN has taken back.
  assert.equal(shownPeriod(game, 3, true)?.number, 2);
  assert.equal(shownPeriod({ gameId: "1", periods: [] }, 1, true), undefined);
});

test("a drive is named by its result, or is the current one", () => {
  const [touchdown, latest] = second.groups;
  assert.equal(groupName(game, touchdown, true), "Touchdown");
  assert.equal(groupName(game, latest, true), "Current drive");
  assert.equal(groupName(game, latest, false), "Drive");
  assert.equal(groupName(game, drive("a"), true), "Drive");
});

test("a drive from an earlier quarter says which", () => {
  assert.equal(driveStart(game, spanning, 1), "From BAL 11 at 2:38");
  assert.equal(driveStart(game, spanning, 2), "From BAL 11 at 2:38 in the 1st");
  assert.equal(
    driveStart(game, drive("d", { startClock: "0:25" }), 2),
    "At 0:25",
  );
  assert.equal(driveStart(game, drive("d"), 2), "");
});

test("the score after a drive needs both teams' points", () => {
  assert.equal(scoreAfter(spanning), undefined);
  const play = {
    id: "1",
    text: "",
    scoringPlay: true,
    homeScore: 0,
    awayScore: 7,
  };
  assert.equal(scoreAfter(drive("a", { plays: [play] })), play);
  assert.equal(scoreAfter(drive("a", { plays: [] })), undefined);
});
