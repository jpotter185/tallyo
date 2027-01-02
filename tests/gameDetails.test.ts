import assert from "node:assert/strict";
import { test } from "node:test";
import { withDetails } from "@/lib/gameDetails";
import { sampleBackendResponse } from "@/lib/sampleData";
import { sampleCurrentGames } from "@/lib/sampleData/schedule";
import { Game, GameDetails } from "@/types/api-contract";

const now = new Date("2026-12-26T17:00:00Z");
const liveGame = (league: string): Game =>
  sampleCurrentGames(league, now, "America/New_York").find(
    ({ gameStatus }) => gameStatus === "STATUS_IN_PROGRESS",
  )!;
const detailsOf = async (game: Game): Promise<GameDetails> =>
  sampleBackendResponse(`/api/v1/games/${game.id}/details`).json();

test("a basketball game gets its stats and chance to win when it's opened", async () => {
  const game = liveGame("cbb");
  assert.equal(game.stats, undefined);
  assert.equal(game.homeWinPercentage, undefined);

  const opened = withDetails(game, await detailsOf(game));
  assert.ok(opened.stats?.homeStats?.totalRebounds);
  assert.ok(Number(opened.homeWinPercentage) > 0);
  assert.equal(opened.homeScore, game.homeScore);
});

test("the other leagues keep what's on the game", async () => {
  const game = liveGame("nfl");
  assert.deepEqual(withDetails(game, await detailsOf(game)), game);
  assert.deepEqual(withDetails(game), game);
  // The backend sends null for what a league doesn't have in its details.
  const details = { stats: null, homeWinPercentage: null };
  const opened = withDetails(game, details as unknown as GameDetails);
  assert.deepEqual(opened, game);
});
