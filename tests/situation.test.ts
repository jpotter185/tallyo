import assert from "node:assert/strict";
import { test } from "node:test";
import { currentSituation, lastPlayOf, winChanceOf } from "@/lib/situation";
import { Game } from "@/types/api-contract";

const game = (fields: Partial<Game>) => fields as Game;

test("the last play has the down it was run on, not the next one", () => {
  // BYU at UGA, January 1, 2027: a turnover on downs.
  const turnover = game({
    lastPlay:
      "(02:33) #14 G.Stockton rush left for 0 yards to the BYU06, TURNOVER ON DOWNS",
    lastPlaySituation: "4th & 1 at BYU 6",
    currentDownAndDistance: "1st & 10 at BYU 6",
    down: "1st & 10",
    ballLocation: "BYU 6",
  });
  assert.equal(currentSituation(turnover), "1st & 10 at BYU 6");
  assert.deepEqual(lastPlayOf(turnover), {
    text: "#14 G.Stockton rush left for 0 yards to the BYU06, TURNOVER ON DOWNS",
    when: "4th & 1 at BYU 6 · 2:33",
  });
});

test("a last play without a down or a time has only its text", () => {
  const text = "E.McPherson kicks 64 yards from CIN 35 to IND 1.";
  assert.deepEqual(lastPlayOf(game({ lastPlay: text })), { text, when: "" });
  // Only a time at the start is the snap's.
  assert.equal(lastPlayOf(game({ lastPlay: "(02:33)" }))?.text, "(02:33)");
  assert.equal(lastPlayOf(game({ lastPlay: "(12:05) Kneel" }))?.when, "12:05");
  assert.equal(lastPlayOf(game({ lastPlay: "" })), null);
});

test("baseball has the count and the outs", () => {
  const count = { balls: 2, strikes: 1 };
  assert.equal(currentSituation(game({ ...count, outs: 1 })), "2-1, 1 out");
  assert.equal(currentSituation(game({ ...count, outs: 0 })), "2-1, 0 outs");
  assert.equal(currentSituation(game(count)), "2-1");
});

test("the down and the ball's place are put together when ESPN doesn't", () => {
  const ball = { currentDownAndDistance: "", ballLocation: "BYU 35" };
  assert.equal(
    currentSituation(game({ ...ball, down: "2nd & 7" })),
    "2nd & 7 at BYU 35",
  );
  assert.equal(currentSituation(game(ball)), "Ball at BYU 35");
});

test("there is no situation at halftime or in hockey", () => {
  const empty = { currentDownAndDistance: "", down: "", ballLocation: "" };
  assert.equal(currentSituation(game(empty)), "");
  assert.equal(currentSituation(game({})), "");
});

test("the chance to win goes by the side a team is on", () => {
  const chances = game({
    homeWinPercentage: "0.8020",
    awayWinPercentage: "0.1980",
  });
  assert.deepEqual(winChanceOf(chances, "awayStats"), {
    left: 0.198,
    right: 0.802,
  });
  assert.equal(winChanceOf(chances, "homeStats")?.left, 0.802);
  assert.equal(winChanceOf(game({}), "awayStats"), null);
  assert.equal(
    winChanceOf(game({ homeWinPercentage: "1.0000" }), "awayStats"),
    null,
  );
});
