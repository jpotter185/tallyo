// Writes the two data files the scorigami chance reads, in src/lib/scorigami:
// every NFL final score through LAST_SEASON, and how often teams score by time
// and lead. Neither goes stale, since /api/past-scores adds later seasons, so this
// only needs a run to refit the rates or to move LAST_SEASON up.
// Usage: node scripts/build-scorigami-data.mjs && npx prettier --write src/lib/scorigami
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const LAST_SEASON = 2025;
// 1920 on, the AFL's ten seasons included (MIT license).
const SCORES_TO_2020 =
  "https://raw.githubusercontent.com/fivethirtyeight/nfl-elo-game/master/data/nfl_games.csv";
const espnSeason = (year, type) =>
  `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${year}&seasontype=${type}&limit=1000`;
// Play by play from nflverse (CC BY 4.0).
const RATE_SEASONS = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const playsUrl = (year) =>
  `https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_${year}.csv.gz`;

// Seconds into the game, and the scoring team's lead. The last value of each
// list is where its last bucket starts.
const TIME_STARTS = [0, 120, 900, 1680, 1800, 1920, 2700, 3300, 3480];
const LEAD_STARTS = [-99, -16, -8, -3, 0, 1, 4, 9, 17];
const FOURTH_QUARTER = 2700;
const REGULATION = 3600;
const MAX_TRY_LEAD = 20;

async function download(url) {
  const response = await fetch(url);
  assert.ok(response.ok, `${url} answered ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  return url.endsWith(".gz") ? gunzipSync(bytes).toString() : bytes.toString();
}

function* csvRows(text) {
  let row = [];
  let start = 0;
  let quoted = false;
  const cell = (end) => text.slice(start, end).replace(/^"|"$/g, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n")) {
      row.push(cell(i));
      start = i + 1;
      if (char === "\n") {
        yield row;
        row = [];
      }
    }
  }
}

function* csvRecords(text, columns) {
  const rows = csvRows(text);
  const header = rows.next().value;
  const indexes = columns.map((column) => header.indexOf(column));
  assert.ok(!indexes.includes(-1), "a column is missing");
  for (const row of rows) {
    yield indexes.map((index) => row[index]);
  }
}

async function pastScores() {
  const byLoser = new Map();
  const add = (one, other) => {
    const [loser, winner] = [Number(one), Number(other)].sort((a, b) => a - b);
    byLoser.set(loser, (byLoser.get(loser) ?? new Set()).add(winner));
  };
  for (const [season, one, other] of csvRecords(
    await download(SCORES_TO_2020),
    ["season", "score1", "score2"],
  )) {
    assert.ok(Number(season) <= 2020 && one !== "" && other !== "");
    add(one, other);
  }
  for (let year = 2021; year <= LAST_SEASON; year++) {
    for (const type of [2, 3]) {
      const { events } = JSON.parse(await download(espnSeason(year, type)));
      for (const { season, competitions, status } of events) {
        const teams = competitions[0].competitors;
        const isProBowl = teams.some(({ team }) => team.abbreviation === "AFC");
        // ESPN goes by calendar year for some of these, so check the season.
        if (
          status.type.name === "STATUS_FINAL" &&
          season.year <= LAST_SEASON &&
          season.type === type &&
          !isProBowl
        ) {
          add(teams[0].score, teams[1].score);
        }
      }
    }
  }
  return [...byLoser]
    .sort(([a], [b]) => a - b)
    .map(([loser, winners]) => [loser, [...winners].sort((a, b) => a - b)]);
}

const bucket = (starts, value) =>
  starts.findLastIndex((start) => value >= start);

// Every score in regulation, with a touchdown and its try as one.
async function scoringEvents() {
  const games = new Map();
  for (const year of RATE_SEASONS) {
    for (const [id, quarter, clock, awayScore, homeScore] of csvRecords(
      await download(playsUrl(year)),
      [
        "game_id",
        "qtr",
        "quarter_seconds_remaining",
        "total_away_score",
        "total_home_score",
      ],
    )) {
      const game = games.get(id) ?? { score: [0, 0], events: [], time: 0 };
      games.set(id, game);
      if (Number(quarter) > 4 || awayScore === "" || awayScore === "NA") {
        continue;
      }
      if (clock !== "" && clock !== "NA") {
        game.time = Number(quarter) * 900 - Number(clock);
      }
      [awayScore, homeScore].map(Number).forEach((score, team) => {
        const points = score - game.score[team];
        const last = game.events.at(-1);
        if (points <= 0) {
          return;
        }
        if (
          points <= 2 &&
          last?.points === 6 &&
          last.team === team &&
          game.time - last.time <= 30
        ) {
          last.points += points;
        } else {
          const lead = game.score[team] - game.score[1 - team];
          game.events.push({ time: game.time, team, points, lead });
        }
        game.score[team] = score;
      });
    }
  }
  return [...games.values()].map(({ events }) => events);
}

const sum = (values) => values.reduce((total, value) => total + value, 0);
const table = () => TIME_STARTS.map(() => LEAD_STARTS.map(() => 0));

// How much a rate rests on the pattern across all times and leads rather than
// on its own bucket, in seconds of play.
const PATTERN_WEIGHT = 3600;

// Scores per minute. Each bucket leans on its time's rate times its lead's, so
// the few minutes that some buckets have can't set a wild rate.
function smoothedRates(counts, seconds) {
  const byTime = TIME_STARTS.map(() => 1);
  const byLead = LEAD_STARTS.map(() => 1);
  for (let round = 0; round < 50; round++) {
    TIME_STARTS.forEach((_, t) => {
      byTime[t] =
        sum(counts[t]) / sum(seconds[t].map((value, l) => value * byLead[l]));
    });
    LEAD_STARTS.forEach((_, l) => {
      byLead[l] =
        sum(counts.map((row) => row[l])) /
        sum(seconds.map((row, t) => row[l] * byTime[t]));
    });
  }
  return counts.map((row, t) =>
    row.map((count, l) => {
      const pattern = byTime[t] * byLead[l];
      const rate =
        (count + pattern * PATTERN_WEIGHT) / (seconds[t][l] + PATTERN_WEIGHT);
      return Number((rate * 60).toFixed(4));
    }),
  );
}

// What touchdowns came to, as [6, 7, 8] shares by the lead before the try.
const PATTERN_TRIES = 30;
function tryShares(touchdowns) {
  const share = (events) =>
    [6, 7, 8].map(
      (points) =>
        events.filter((event) => event.points === points).length /
        events.length,
    );
  const usual = share(touchdowns);
  const leads = Array.from(
    { length: 2 * MAX_TRY_LEAD + 1 },
    (_, index) => index - MAX_TRY_LEAD,
  );
  return leads.map((lead) => {
    const tries = touchdowns.filter(
      (event) =>
        Math.max(-MAX_TRY_LEAD, Math.min(MAX_TRY_LEAD, event.lead + 6)) ===
        lead,
    );
    return [6, 7, 8].map((points, index) => {
      const count = tries.filter((event) => event.points === points).length;
      return Number(
        (
          (count + usual[index] * PATTERN_TRIES) /
          (tries.length + PATTERN_TRIES)
        ).toFixed(3),
      );
    });
  });
}

async function scoringRates() {
  const games = await scoringEvents();
  const seconds = table();
  const fieldGoals = table();
  const touchdowns = table();
  let safeties = 0;
  for (const events of games) {
    const score = [0, 0];
    let time = 0;
    for (const event of [...events, { time: REGULATION }]) {
      while (time < event.time) {
        const t = bucket(TIME_STARTS, time);
        const until = Math.min(event.time, TIME_STARTS[t + 1] ?? REGULATION);
        for (const lead of [score[0] - score[1], score[1] - score[0]]) {
          seconds[t][bucket(LEAD_STARTS, lead)] += until - time;
        }
        time = until;
      }
      if (event.points) {
        const t = bucket(TIME_STARTS, Math.min(event.time, REGULATION - 1));
        const l = bucket(LEAD_STARTS, event.lead);
        if (event.points === 3) fieldGoals[t][l]++;
        else if (event.points >= 6) touchdowns[t][l]++;
        else safeties++;
        score[event.team] += event.points;
      }
    }
  }
  const scored = games.flat().filter(({ points }) => points >= 6);
  const isLate = ({ time }) => time >= FOURTH_QUARTER;
  return {
    TIME_STARTS,
    LEAD_STARTS,
    FIELD_GOALS: smoothedRates(fieldGoals, seconds),
    TOUCHDOWNS: smoothedRates(touchdowns, seconds),
    SAFETIES: Number(((safeties / sum(seconds.flat())) * 60).toFixed(5)),
    TRIES: tryShares(scored.filter((event) => !isLate(event))),
    LATE_TRIES: tryShares(scored.filter(isLate)),
  };
}

const directory = new URL("../src/lib/scorigami/", import.meta.url);
const generated =
  "// Written by scripts/build-scorigami-data.mjs. Don't edit by hand.\n";

const scores = await pastScores();
await writeFile(
  new URL("pastScores.generated.ts", directory),
  `${generated}
// The last season whose scores are all here.
export const LAST_SEASON = ${LAST_SEASON};

// Each losing score, with every winning score it has been final with.
export const PAST_SCORES: Record<number, string> = {
${scores.map(([loser, winners]) => `  ${loser}: "${winners.join(" ")}",`).join("\n")}
};
`,
);
console.log(`${sum(scores.map(([, winners]) => winners.length))} scores`);

const rates = await scoringRates();
const comments = {
  TIME_STARTS: "Seconds into the game at which each row below starts.",
  LEAD_STARTS: "The scoring team's lead at which each column below starts.",
  FIELD_GOALS: "Field goals a minute for one team, by time and lead.",
  TOUCHDOWNS: "Touchdowns a minute for one team, by time and lead.",
  SAFETIES: "Two-point scores a minute for one team, tries aside.",
  TRIES: `Shares of touchdowns that end up worth 6, 7 and 8 points, by the lead
// before the try, from ${-MAX_TRY_LEAD} or worse to ${MAX_TRY_LEAD} or better.`,
  LATE_TRIES: "The same in the fourth quarter.",
};
await writeFile(
  new URL("scoringRates.generated.ts", directory),
  `${generated}// From the plays of the ${RATE_SEASONS[0]} to ${RATE_SEASONS.at(-1)} NFL seasons.
${Object.entries(rates)
  .map(
    ([name, value]) =>
      `\n// ${comments[name]}\nexport const ${name} = ${JSON.stringify(value)};`,
  )
  .join("\n")}
`,
);
