// Checks that sample data shows in Vercel previews and nowhere else. Starts the
// built app once per environment and calls its API routes. Needs `npm run build`
// first. Usage: npm run check:sample-data
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";

const APP_PORT = 3411;
const APP = `http://localhost:${APP_PORT}`;
const TIME_ZONE = "America/New_York";
const BANNER = "Preview with sample data";
const LEAGUES = ["nfl", "cfb", "nhl", "mls", "mlb", "cbb"];

// A stand-in backend, which can also be "down".
const backendDown = { code: "DOWN", message: "backend is down" };
const backendUp = [{ id: "from-the-backend" }];
let isBackendUp = true;
const backend = createServer((_request, response) => {
  response.writeHead(isBackendUp ? 200 : 503, {
    "content-type": "application/json",
  });
  response.end(JSON.stringify(isBackendUp ? backendUp : backendDown));
});
backend.listen(0);
await once(backend, "listening");
const backendUrl = `http://localhost:${backend.address().port}`;

async function withApp(variables, check) {
  const env = { ...process.env, ...variables };
  for (const [name, value] of Object.entries(variables)) {
    if (value === undefined) {
      delete env[name];
    }
  }
  const app = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(APP_PORT)],
    { env, stdio: "ignore" },
  );
  const exited = once(app, "exit");
  try {
    await waitUntilReady(app);
    await check();
  } finally {
    app.kill();
    await exited;
  }
}

async function waitUntilReady(app) {
  for (let attempt = 0; attempt < 120; attempt++) {
    assert.equal(app.exitCode, null, "next start stopped early");
    try {
      await fetch(`${APP}/api/leagues`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("next start didn't answer in 30 seconds");
}

async function getJson(path) {
  const response = await fetch(`${APP}${path}`);
  assert.equal(response.status, 200, `${path} answered ${response.status}`);
  return response.json();
}

// Everything but exactly "preview" has to use the backend, whatever state the
// backend is in.
for (const vercelEnv of ["production", "development", "", undefined]) {
  await withApp(
    { VERCEL_ENV: vercelEnv, BACKEND_URL: backendUrl },
    async () => {
      isBackendUp = true;
      assert.deepEqual(await getJson("/api/leagues"), backendUp);

      isBackendUp = false;
      for (const path of [
        "/api/leagues",
        `/api/games/current?league=nfl&timezone=${TIME_ZONE}`,
        `/api/games?league=nhl&date=2026-01-01&timezone=${TIME_ZONE}`,
        `/api/context?league=mlb&mode=date&timezone=${TIME_ZONE}`,
        "/api/standings?league=nfl",
        "/api/scorigami?league=nfl",
        "/api/games/9020000000/details",
        "/api/games/9020000000/plays",
      ]) {
        const response = await fetch(`${APP}${path}`);
        assert.equal(
          response.status,
          503,
          `${path} hid that the backend is down`,
        );
        assert.deepEqual(await response.json(), backendDown);
      }

      // A league page is rendered per request, unlike the prebuilt dashboard.
      const page = await (await fetch(`${APP}/nfl`)).text();
      assert.ok(!page.includes(BANNER), "the sample data banner showed");
    },
  );

  await withApp({ VERCEL_ENV: vercelEnv, BACKEND_URL: "" }, async () => {
    const response = await fetch(`${APP}/api/leagues`);
    assert.equal(response.status, 500, "a missing BACKEND_URL was hidden");
  });
  console.log(`ok: VERCEL_ENV=${JSON.stringify(vercelEnv)} uses the backend`);
}

// Previews get data for everything the pages request, with no backend at all.
await withApp({ VERCEL_ENV: "preview", BACKEND_URL: "" }, async () => {
  const page = await (await fetch(`${APP}/nfl`)).text();
  assert.ok(page.includes(BANNER), "the sample data banner is missing");

  const leagues = await getJson("/api/leagues");
  assert.deepEqual(leagues.map(({ id }) => id).sort(), [...LEAGUES].sort());

  const firstGames = await getJson("/api/scorigami?league=nfl");
  assert.equal(firstGames["20-17"], "", "no past scores");

  const statuses = new Set();
  for (const { id: league, contextMode } of leagues) {
    const query = `league=${league}&timezone=${TIME_ZONE}`;
    const standings = await getJson(`/api/standings?league=${league}`);
    assert.ok(standings.length > 0, `${league} has no standings`);

    const context = await getJson(`/api/context?${query}&mode=${contextMode}`);
    const selection =
      contextMode === "date"
        ? `date=${context[0]}`
        : `year=${context.year}&seasonType=${context.seasonType}&week=${context.week}`;
    const games = [
      ...(await getJson(`/api/games?${query}&${selection}`)),
      ...(await getJson(`/api/games/current?${query}`)),
    ];
    assert.ok(games.length > 0, `${league} has no games`);
    for (const game of games) {
      statuses.add(game.gameStatus);
      const details = await getJson(`/api/games/${game.id}/details`);
      assert.equal(details.gameId, game.id);
      // Season leaders until a game starts, then only its own. Baseball has
      // neither in the backend, nor does a game whose teams aren't known.
      const isUpcoming = game.gameStatus === "STATUS_SCHEDULED";
      if (isUpcoming) {
        assert.equal(details.leaders.length, 0, `${game.id} hasn't started`);
        assert.equal(
          details.seasonLeaders.length > 0,
          league !== "mlb" && game.homeTeam.name !== "TBD",
          `${league} season leaders`,
        );
      } else if (game.gameStatus !== "STATUS_POSTPONED") {
        assert.equal(details.seasonLeaders.length, 0, `${game.id} has started`);
        // What the team stat bars are drawn from.
        // College basketball has them in the details instead.
        const stats = league === "cbb" ? details.stats : game.stats;
        for (const side of [stats?.homeStats, stats?.awayStats]) {
          assert.ok(Object.keys(side ?? {}).length >= 8, `${game.id} stats`);
        }
        assert.ok(game.homeTeam.primaryColor, `${game.id} team colors`);
      }
      // A table has the team's total once the game has started, never on a lineup.
      for (const { category, labels, totals } of details.players) {
        assert.equal(
          totals?.length,
          isUpcoming ? undefined : labels.length,
          `${game.id} ${category} totals`,
        );
      }
      const last = details.scoringPlays.at(-1);
      if (last?.homeScore != null) {
        assert.equal(String(last.homeScore), game.homeScore);
        assert.equal(String(last.awayScore), game.awayScore);
      }
      // The play by play has the same scoring plays as the list of them.
      const { gameId, periods } = await getJson(`/api/games/${game.id}/plays`);
      assert.equal(gameId, game.id);
      const plays = periods.flatMap(({ groups }) =>
        groups.flatMap((group) => group.plays),
      );
      assert.equal(
        plays.length > 0,
        !isUpcoming && game.gameStatus !== "STATUS_POSTPONED",
        `${game.id} plays`,
      );
      const scoring = plays.filter(({ scoringPlay }) => scoringPlay);
      if (league === "cbb") {
        // It has no list of them, so the last one has to have the score.
        assert.equal(details.scoringPlays.length, 0, `${game.id} list`);
        if (scoring.length > 0) {
          const { homeScore, awayScore } = scoring.at(-1);
          assert.equal(String(homeScore), game.homeScore, game.id);
          assert.equal(String(awayScore), game.awayScore, game.id);
        }
        continue;
      }
      assert.deepEqual(
        scoring.map(({ text, homeScore }) => [text, homeScore]),
        details.scoringPlays.map(({ displayText, homeScore }) => [
          displayText,
          homeScore,
        ]),
        `${game.id} scoring plays`,
      );
    }
  }
  for (const status of ["SCHEDULED", "IN_PROGRESS", "FINAL"]) {
    assert.ok(statuses.has(`STATUS_${status}`), `no ${status} sample game`);
  }
  console.log("ok: VERCEL_ENV=preview shows sample data for every league");
});

backend.close();
