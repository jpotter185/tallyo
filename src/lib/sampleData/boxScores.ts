import {
  GameDetails,
  PlayerStatGroup,
  PlayerStatLine,
  StatLeader,
  TeamStats,
} from "@/types/api-contract";
import type { SampleGame } from "./games";
import {
  BASKETBALL_BENCH,
  BASKETBALL_STARTERS,
  BATTERS,
  FOOTBALL,
  HOCKEY_SKATERS,
  SOCCER_ATTACKERS,
  SamplePlay,
  Side,
  scoreOf,
} from "./plays";
import { Random, samplePlayer, seededRandom } from "./random";

const SIDES: Side[] = ["away", "home"];
const FIELD_POSITIONS = ["CF", "SS", "RF", "1B", "DH", "3B", "LF", "C", "2B"];
const PITCHERS = [9, 10, 11];

function sidePlays({ plays }: SampleGame, side: Side): SamplePlay[] {
  return plays.filter((play) => play.side === side);
}

// Share of the game played, so a live game's totals are smaller than a final's.
const PERIODS: Record<string, number> = {
  football: 4,
  hockey: 3,
  basketball: 2,
};

function progress({ moment, profile }: SampleGame): number {
  return moment ? moment.period / (PERIODS[profile] ?? 9) : 1;
}

function average(total: number, count: number, digits = 1): string {
  return count > 0 ? (total / count).toFixed(digits) : (0).toFixed(digits);
}

const sumOf = <T>(items: T[], value: (item: T) => number): number =>
  items.reduce((sum, item) => sum + value(item), 0);

function statRandom(game: SampleGame, side: Side): Random {
  return seededRandom(`${game.id}:${side}:stats`);
}

// Football ------------------------------------------------------------------

function footballBox(game: SampleGame, side: Side) {
  const random = statRandom(game, side);
  const share = progress(game);
  const scaled = (min: number, max: number) =>
    Math.max(1, Math.round(random.int(min, max) * share));
  const plays = sidePlays(game, side);
  const touchdowns = (number: number, passing: boolean) =>
    plays.filter(
      (play) =>
        play.type === "TD" &&
        play.players[0] === number &&
        play.players.length > 1 === passing,
    ).length;

  const receivers = FOOTBALL.receivers.map((number, index) => {
    const catches = scaled(7 - index, 10 - index * 2);
    const yards = catches * random.int(8, 16);
    return {
      number,
      catches,
      yards,
      touchdowns: touchdowns(number, true),
      targets: catches + random.int(0, 3),
      long: Math.min(yards, random.int(18, 48)),
    };
  });
  const backs = FOOTBALL.backs.map((number, index) => {
    const carries = scaled(index === 0 ? 14 : 5, index === 0 ? 24 : 10);
    const yards = Math.round(carries * (3 + random.next() * 2.5));
    return {
      number,
      carries,
      yards,
      touchdowns: touchdowns(number, false),
      long: Math.min(yards, random.int(9, 31)),
    };
  });
  const defenders = FOOTBALL.defenders
    .map((number, index) => ({
      number,
      tackles: scaled(4, 12 - index),
      sacks: index === 1 ? 1 : 0,
    }))
    .sort((a, b) => b.tackles - a.tackles);
  const completions = receivers.reduce((sum, r) => sum + r.catches, 0);
  return {
    receivers,
    backs,
    // College counts sacks as rushing, so its passing table leaves them out.
    sacksTaken: game.league === "nfl" ? { count: 1, yards: 7 } : null,
    defenders,
    completions,
    attempts: receivers.reduce((sum, r) => sum + r.targets, 0),
    passingYards: receivers.reduce((sum, r) => sum + r.yards, 0),
    passingTouchdowns: receivers.reduce((sum, r) => sum + r.touchdowns, 0),
    carries: backs.reduce((sum, b) => sum + b.carries, 0),
    rushingYards: backs.reduce((sum, b) => sum + b.yards, 0),
    fieldGoals: plays.filter((play) => play.type === "FG").length,
    extraPoints: plays.filter((play) => play.type === "TD").length,
    interceptions: random.int(0, 1),
  };
}

function footballTeamStats(game: SampleGame, side: Side) {
  const box = footballBox(game, side);
  const random = seededRandom(`${game.id}:${side}:team`);
  const passingDowns = Math.round(box.completions * 0.5);
  const rushingDowns = Math.round(box.carries * 0.25);
  // Both sides' possession has to add up, so it comes from one seed.
  const minutes = Math.round(60 * progress(game));
  const netPassingYards = box.passingYards - (box.sacksTaken?.yards ?? 0);
  const awayMinutes = Math.round(
    minutes * (0.42 + seededRandom(`${game.id}:clock`).next() * 0.16),
  );
  return {
    possessionTime: `${side === "away" ? awayMinutes : minutes - awayMinutes}:00`,
    totalDrives: String(Math.max(2, Math.round(11 * progress(game)))),
    totalYards: String(netPassingYards + box.rushingYards),
    netPassingYards: String(netPassingYards),
    yardsPerPass: average(
      netPassingYards,
      box.attempts + (box.sacksTaken?.count ?? 0),
    ),
    rushingYards: String(box.rushingYards),
    yardsPerRushAttempt: average(box.rushingYards, box.carries),
    turnovers: String(box.interceptions),
    firstDowns: String(passingDowns + rushingDowns),
    firstDownsPassing: String(passingDowns),
    firstDownsRushing: String(rushingDowns),
    thirdDownEff: `${random.int(2, 6)}-${random.int(8, 14)}`,
    fourthDownEff: `${random.int(0, 1)}-${random.int(1, 2)}`,
    totalPenaltiesYards: `${random.int(2, 8)}-${random.int(15, 70)}`,
    // ESPN has none for college.
    ...(game.league === "nfl" && {
      redZoneAttempts: `${random.int(0, 2)}-${random.int(2, 4)}`,
    }),
  };
}

function line(teamId: number, number: number, stats: (string | number)[]) {
  return { ...samplePlayer(teamId, number), stats: stats.map(String) };
}

function footballPlayers(game: SampleGame, side: Side): PlayerStatGroup[] {
  const teamId = game.teams[side].id;
  const box = footballBox(game, side);
  const group = (
    category: string,
    labels: string[],
    players: PlayerStatLine[],
    totals: (string | number)[],
  ) => ({ teamId, category, labels, players, totals: totals.map(String) });
  const { sacksTaken, backs, receivers, defenders } = box;
  const defensiveSacks = sumOf(defenders, ({ sacks }) => sacks);
  const isNfl = game.league === "nfl";
  const kicking = [
    `${box.fieldGoals}/${box.fieldGoals}`,
    box.fieldGoals > 0 ? "100.0" : "0.0",
    box.fieldGoals > 0 ? 44 : 0,
    `${box.extraPoints}/${box.extraPoints}`,
    box.fieldGoals * 3 + box.extraPoints,
  ];
  return [
    group(
      "passing",
      [
        ...["C/ATT", "YDS", "AVG", "TD", "INT"],
        ...(sacksTaken ? ["SACKS", "QBR", "RTG"] : ["QBR"]),
      ],
      [
        line(teamId, FOOTBALL.quarterback, [
          `${box.completions}/${box.attempts}`,
          box.passingYards,
          average(box.passingYards, box.attempts),
          box.passingTouchdowns,
          box.interceptions,
          ...(sacksTaken
            ? [`${sacksTaken.count}-${sacksTaken.yards}`, "71.4", "98.6"]
            : ["71.4"]),
        ]),
      ],
      [
        `${box.completions}/${box.attempts}`,
        box.passingYards - (sacksTaken?.yards ?? 0),
        average(box.passingYards, box.attempts),
        box.passingTouchdowns,
        box.interceptions,
        ...(sacksTaken
          ? [`${sacksTaken.count}-${sacksTaken.yards}`, "--", "98.6"]
          : ["--"]),
      ],
    ),
    group(
      "rushing",
      ["CAR", "YDS", "AVG", "TD", "LONG"],
      box.backs.map((back) =>
        line(teamId, back.number, [
          back.carries,
          back.yards,
          average(back.yards, back.carries),
          back.touchdowns,
          back.long,
        ]),
      ),
      [
        box.carries,
        box.rushingYards,
        average(box.rushingYards, box.carries),
        sumOf(backs, ({ touchdowns }) => touchdowns),
        Math.max(...backs.map(({ long }) => long)),
      ],
    ),
    group(
      "receiving",
      [...["REC", "YDS", "AVG", "TD", "LONG"], ...(isNfl ? ["TGTS"] : [])],
      box.receivers.map((receiver) =>
        line(teamId, receiver.number, [
          receiver.catches,
          receiver.yards,
          average(receiver.yards, receiver.catches),
          receiver.touchdowns,
          receiver.long,
          ...(isNfl ? [receiver.targets] : []),
        ]),
      ),
      [
        box.completions,
        box.passingYards,
        average(box.passingYards, box.completions),
        box.passingTouchdowns,
        Math.max(...receivers.map(({ long }) => long)),
        ...(isNfl ? [box.attempts] : []),
      ],
    ),
    group(
      "defensive",
      [
        ...["TOT", "SOLO", "SACKS", "TFL", "PD"],
        ...[isNfl ? "QB HTS" : "QB HUR", "TD"],
      ],
      box.defenders.map((defender) =>
        line(teamId, defender.number, [
          defender.tackles,
          Math.ceil(defender.tackles * 0.6),
          defender.sacks,
          defender.sacks,
          0,
          defender.sacks,
          0,
        ]),
      ),
      [
        sumOf(defenders, ({ tackles }) => tackles),
        sumOf(defenders, ({ tackles }) => Math.ceil(tackles * 0.6)),
        defensiveSacks,
        defensiveSacks,
        0,
        defensiveSacks,
        0,
      ],
    ),
    // One kicker, so the team's line is the same.
    group(
      "kicking",
      ["FG", "PCT", "LONG", "XP", "PTS"],
      [line(teamId, FOOTBALL.kicker, kicking)],
      kicking,
    ),
  ];
}

function leader(
  name: string,
  displayName: string,
  teamId: number,
  number: number,
  value: number,
  displayValue = String(value),
): StatLeader {
  const { playerName, playerShortName } = samplePlayer(teamId, number);
  return {
    name,
    displayName,
    value,
    displayValue,
    playerName,
    playerShortName,
    teamId,
  };
}

const best = <T>(items: T[], value: (item: T) => number): T =>
  items.reduce((top, item) => (value(item) > value(top) ? item : top));

function footballLeaders(game: SampleGame, side: Side): StatLeader[] {
  const teamId = game.teams[side].id;
  const box = footballBox(game, side);
  const back = best(box.backs, (b) => b.yards);
  const receiver = best(box.receivers, (r) => r.yards);
  const withTouchdowns = (text: string, touchdowns: number) =>
    touchdowns > 0 ? `${text}, ${touchdowns} TD` : text;
  return [
    leader(
      "passingYards",
      "Passing Yards",
      teamId,
      FOOTBALL.quarterback,
      box.passingYards,
      withTouchdowns(
        `${box.completions}/${box.attempts}, ${box.passingYards} YDS`,
        box.passingTouchdowns,
      ),
    ),
    leader(
      "rushingYards",
      "Rushing Yards",
      teamId,
      back.number,
      back.yards,
      withTouchdowns(`${back.carries} CAR, ${back.yards} YDS`, back.touchdowns),
    ),
    leader(
      "receivingYards",
      "Receiving Yards",
      teamId,
      receiver.number,
      receiver.yards,
      withTouchdowns(
        `${receiver.catches} REC, ${receiver.yards} YDS`,
        receiver.touchdowns,
      ),
    ),
    leader("sacks", "Sacks", teamId, FOOTBALL.defenders[1], 1),
    leader(
      "totalTackles",
      "Tackles",
      teamId,
      box.defenders[0].number,
      box.defenders[0].tackles,
    ),
  ];
}

// Hockey --------------------------------------------------------------------

function hockeyTeamStats(game: SampleGame, side: Side) {
  const random = statRandom(game, side);
  const share = progress(game);
  const scaled = (min: number, max: number) =>
    Math.round(random.int(min, max) * share);
  const awayFaceoffs = seededRandom(`${game.id}:faceoffs`).int(40, 60);
  const faceoffPercent = side === "away" ? awayFaceoffs : 100 - awayFaceoffs;
  const opportunities = random.int(1, 5);
  const powerPlayGoals = Math.min(1, sidePlays(game, side).length);
  const penalties = random.int(1, 6);
  return {
    shotsTotal: String(sidePlays(game, side).length + scaled(18, 32)),
    faceoffPercent: `${faceoffPercent}.0`,
    faceoffsWon: String(Math.round(faceoffPercent * 0.6 * share)),
    penalties: String(penalties),
    penaltyMinutes: String(penalties * 2),
    powerPlayPct: average(powerPlayGoals * 100, opportunities),
    powerPlayOpportunities: String(opportunities),
    powerPlayGoals: String(powerPlayGoals),
    takeaways: String(scaled(3, 12)),
    giveaways: String(scaled(3, 14)),
    hits: String(scaled(12, 34)),
    blockedShots: String(scaled(8, 20)),
    shortHandedGoals: "0",
  };
}

function hockeyLeaders(game: SampleGame, side: Side): StatLeader[] {
  const teamId = game.teams[side].id;
  const plays = sidePlays(game, side);
  const skaters = HOCKEY_SKATERS.map((number) => {
    const goals = plays.filter((play) => play.players[0] === number).length;
    const assists = plays.filter((play) =>
      play.players.slice(1).includes(number),
    ).length;
    return { number, goals, assists, points: goals + assists };
  });
  return (
    [
      ["goals", "Goals"],
      ["assists", "Assists"],
      ["points", "Points"],
    ] as const
  ).flatMap(([name, displayName]) => {
    const top = best(skaters, (skater) => skater[name]);
    return top[name] > 0
      ? [leader(name, displayName, teamId, top.number, top[name])]
      : [];
  });
}

// Soccer --------------------------------------------------------------------

function soccerShots(game: SampleGame, side: Side) {
  const random = statRandom(game, side);
  const onTarget = sidePlays(game, side).length + random.int(1, 4);
  return { onTarget, total: onTarget + random.int(3, 9), random };
}

function soccerTeamStats(game: SampleGame, side: Side) {
  const { onTarget, total, random } = soccerShots(game, side);
  const other: Side = side === "home" ? "away" : "home";
  const awayPossession = seededRandom(`${game.id}:ball`).int(38, 62);
  return {
    totalShots: String(total),
    shotsOnTarget: String(onTarget),
    possessionPct: `${side === "away" ? awayPossession : 100 - awayPossession}`,
    foulsCommitted: String(random.int(7, 17)),
    yellowCards: String(random.int(0, 4)),
    redCards: "0",
    wonCorners: String(random.int(2, 9)),
    offsides: String(random.int(0, 4)),
    saves: String(
      soccerShots(game, other).onTarget - sidePlays(game, other).length,
    ),
  };
}

function soccerLeaders(game: SampleGame, side: Side): StatLeader[] {
  const teamId = game.teams[side].id;
  const { saves } = soccerTeamStats(game, side);
  const random = seededRandom(`${game.id}:${side}:leaders`);
  const scorer =
    sidePlays(game, side)[0]?.players[0] ?? random.pick(SOCCER_ATTACKERS);
  return [
    leader("totalShots", "Total Shots", teamId, scorer, 3),
    leader("accuratePasses", "Accurate Passes", teamId, 7, random.int(48, 82)),
    leader("saves", "Saves", teamId, 11, Number(saves)),
  ];
}

// Baseball ------------------------------------------------------------------

function baseballBox(game: SampleGame, side: Side) {
  const random = statRandom(game, side);
  const plays = sidePlays(game, side);
  const share = progress(game);
  return BATTERS.map((number) => {
    const driving = plays.filter((play) => play.players[0] === number);
    const homeRuns = driving.filter((play) => play.text.includes("homered"));
    const atBats = Math.max(1, Math.round(random.int(3, 5) * share));
    const hits = Math.max(driving.length, random.next() < 0.3 ? 1 : 0);
    return {
      number,
      atBats: Math.max(atBats, hits),
      hits,
      runs: plays.reduce(
        (sum, play) =>
          sum + play.players.slice(1).filter((n) => n === number).length,
        0,
      ),
      rbis: driving.reduce((sum, play) => sum + play.points, 0),
      homeRuns: homeRuns.length,
      doubles: driving.filter((play) => play.text.includes("doubled")).length,
      walks: random.next() < 0.25 ? 1 : 0,
      strikeouts: Math.min(random.int(0, 2), Math.max(0, atBats - hits)),
    };
  });
}

type BatterStat = Exclude<
  keyof ReturnType<typeof baseballBox>[number],
  "number"
>;

function baseballTeamStats(game: SampleGame, side: Side) {
  const batters = baseballBox(game, side);
  const random = seededRandom(`${game.id}:${side}:team`);
  const total = (stat: BatterStat) =>
    batters.reduce((sum, batter) => sum + batter[stat], 0);
  return {
    "batting.runs": String(total("runs")),
    "batting.hits": String(total("hits")),
    "fielding.errors": String(random.int(0, 2)),
    "batting.homeRuns": String(total("homeRuns")),
    "batting.RBIs": String(total("rbis")),
    "batting.doubles": String(total("doubles")),
    "batting.triples": "0",
    "batting.stolenBases": String(random.int(0, 2)),
    "batting.walks": String(total("walks")),
    "batting.strikeouts": String(total("strikeouts")),
    "batting.runnersLeftOnBase": String(random.int(3, 10)),
    "batting.avg": average(total("hits"), total("atBats"), 3).replace(
      "0.",
      ".",
    ),
    "pitching.pitches": String(
      Math.round(random.int(118, 158) * progress(game)),
    ),
  };
}

function batter(teamId: number, number: number, stats: (string | number)[]) {
  return {
    ...line(teamId, number, stats),
    position: FIELD_POSITIONS[number],
    batOrder: number + 1,
    starter: true,
  };
}

// Before the first pitch the details carry the lineup with season stats.
function baseballLineup(game: SampleGame, side: Side): PlayerStatGroup[] {
  const teamId = game.teams[side].id;
  const random = statRandom(game, side);
  return [
    {
      teamId,
      category: "batting",
      labels: ["AVG", "HR", "RBI", "OBP", "SLG"],
      players: BATTERS.map((number) =>
        batter(teamId, number, [
          `.${random.int(208, 318)}`,
          random.int(2, 38),
          random.int(18, 104),
          `.${random.int(320, 399)}`,
          `.${random.int(400, 560)}`,
        ]),
      ),
    },
  ];
}

function baseballPlayers(game: SampleGame, side: Side): PlayerStatGroup[] {
  const teamId = game.teams[side].id;
  const other: Side = side === "home" ? "away" : "home";
  const random = seededRandom(`${game.id}:${side}:pitching`);
  const allowed = scoreOf(game.plays)[other];
  const hitsAllowed = baseballBox(game, other).reduce(
    (sum, { hits }) => sum + hits,
    0,
  );
  const innings = game.moment?.period ?? 9;
  const relievers = innings > 6 ? 2 : 0;
  const batters = baseballBox(game, side);
  const batted = (stat: BatterStat) => sumOf(batters, (batter) => batter[stat]);
  const starterWalks = random.int(0, 3);
  const strikeouts = [
    random.int(2, 9),
    ...PITCHERS.slice(1, 1 + relievers).map(() => random.int(0, 3)),
  ];
  return [
    {
      teamId,
      category: "batting",
      labels: ["H-AB", "AB", "R", "H", "RBI", "HR", "BB", "K", "#P", "AVG"],
      totals: [
        `${batted("hits")}-${batted("atBats")}`,
        batted("atBats"),
        batted("runs"),
        batted("hits"),
        batted("rbis"),
        batted("homeRuns"),
        batted("walks"),
        batted("strikeouts"),
        batted("atBats") * 4,
        "",
      ].map(String),
      players: batters.map((stats) =>
        batter(teamId, stats.number, [
          `${stats.hits}-${stats.atBats}`,
          stats.atBats,
          stats.runs,
          stats.hits,
          stats.rbis,
          stats.homeRuns,
          stats.walks,
          stats.strikeouts,
          stats.atBats * 4,
          `.${random.int(208, 318)}`,
        ]),
      ),
    },
    {
      teamId,
      category: "pitching",
      labels: ["IP", "H", "R", "ER", "BB", "K", "HR", "PC-ST", "ERA"],
      totals: [
        `${innings}.0`,
        hitsAllowed,
        allowed,
        allowed,
        starterWalks,
        sumOf(strikeouts, (count) => count),
        0,
        relievers ? "116-75" : "88-57",
        "",
      ].map(String),
      // The starter carries the damage, and relievers take the late innings.
      players: PITCHERS.slice(0, 1 + relievers).map((number, index) => ({
        ...line(
          teamId,
          number,
          index === 0
            ? [
                `${innings - relievers}.0`,
                hitsAllowed,
                allowed,
                allowed,
                starterWalks,
                strikeouts[index],
                0,
                "88-57",
                "3.42",
              ]
            : ["1.0", 0, 0, 0, 0, strikeouts[index], 0, "14-9", "2.87"],
        ),
        position: "P",
        batOrder: 0,
        starter: index === 0,
      })),
    },
  ];
}

// Basketball ----------------------------------------------------------------

function basketballBox(game: SampleGame, side: Side) {
  const random = statRandom(game, side);
  const plays = sidePlays(game, side);
  const share = progress(game);
  return [...BASKETBALL_STARTERS, ...BASKETBALL_BENCH].map((number) => {
    const isStarter = BASKETBALL_STARTERS.includes(number);
    const scored = plays.filter((play) => play.players[0] === number);
    const made = (points: number) =>
      scored.filter((play) => play.points === points).length;
    const missed = (most: number) => Math.round(random.int(0, most) * share);
    const threes = made(3);
    const threesMissed = missed(4);
    const offensive = missed(isStarter ? 3 : 1);
    return {
      number,
      isStarter,
      minutes: Math.round(random.int(...MINUTES[isStarter ? 0 : 1]) * share),
      points: sumOf(scored, ({ points }) => points),
      fieldGoals: threes + made(2),
      fieldGoalsTried: threes + made(2) + threesMissed + missed(5),
      threes,
      threesTried: threes + threesMissed,
      freeThrows: made(1),
      freeThrowsTried: made(1) + missed(1),
      offensive,
      rebounds: offensive + Math.round(random.int(1, 6) * share),
      assists: plays.filter((play) => play.players[1] === number).length,
      turnovers: missed(3),
      steals: missed(2),
      blocks: missed(2),
      fouls: missed(4),
    };
  });
}

const MINUTES: [min: number, max: number][] = [
  [26, 36],
  [8, 16],
];

type ShooterStat = Exclude<
  keyof ReturnType<typeof basketballBox>[number],
  "number" | "isStarter"
>;

function basketballTotal(game: SampleGame, side: Side) {
  const players = basketballBox(game, side);
  return (stat: ShooterStat) => sumOf(players, (player) => player[stat]);
}

function basketballTeamStats(game: SampleGame, side: Side) {
  const total = basketballTotal(game, side);
  const random = seededRandom(`${game.id}:${side}:team`);
  const leads: Record<Side, number> = { home: 0, away: 0 };
  const score = { home: 0, away: 0 };
  for (const play of game.plays) {
    score[play.side] += play.points;
    leads.home = Math.max(leads.home, score.home - score.away);
    leads.away = Math.max(leads.away, score.away - score.home);
  }
  const awayLed = seededRandom(`${game.id}:lead`).int(20, 75);
  return {
    "fieldGoalsMade-fieldGoalsAttempted": `${total("fieldGoals")}-${total("fieldGoalsTried")}`,
    "threePointFieldGoalsMade-threePointFieldGoalsAttempted": `${total("threes")}-${total("threesTried")}`,
    "freeThrowsMade-freeThrowsAttempted": `${total("freeThrows")}-${total("freeThrowsTried")}`,
    totalRebounds: String(total("rebounds")),
    offensiveRebounds: String(total("offensive")),
    assists: String(total("assists")),
    steals: String(total("steals")),
    blocks: String(total("blocks")),
    totalTurnovers: String(total("turnovers")),
    fouls: String(total("fouls")),
    pointsInPaint: String(random.int(8, 20) * 2),
    fastBreakPoints: String(random.int(2, 14)),
    turnoverPoints: String(random.int(4, 20)),
    largestLead: String(leads[side]),
    leadPercentage: String(side === "away" ? awayLed : 95 - awayLed),
  };
}

function basketballPlayers(game: SampleGame, side: Side): PlayerStatGroup[] {
  const teamId = game.teams[side].id;
  const total = basketballTotal(game, side);
  const row = (stat: (name: ShooterStat) => number) => [
    stat("points"),
    `${stat("fieldGoals")}-${stat("fieldGoalsTried")}`,
    `${stat("threes")}-${stat("threesTried")}`,
    `${stat("freeThrows")}-${stat("freeThrowsTried")}`,
    stat("rebounds"),
    stat("assists"),
    stat("turnovers"),
    stat("steals"),
    stat("blocks"),
    stat("offensive"),
    stat("rebounds") - stat("offensive"),
    stat("fouls"),
  ];
  return [
    {
      teamId,
      category: "players",
      labels: [
        ...["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "TO", "STL", "BLK"],
        ...["OREB", "DREB", "PF"],
      ],
      totals: ["", ...row(total)].map(String),
      players: basketballBox(game, side).map((player) => ({
        ...line(teamId, player.number, [
          player.minutes,
          ...row((stat) => player[stat]),
        ]),
        position: ["G", "G", "F", "F", "C"][player.number % 5],
        starter: player.isStarter,
      })),
    },
  ];
}

function basketballLeaders(game: SampleGame, side: Side): StatLeader[] {
  const players = basketballBox(game, side);
  return (
    [
      ["points", "Points"],
      ["rebounds", "Rebounds"],
      ["assists", "Assists"],
    ] as const
  ).map(([name, displayName]) => {
    const top = best(players, (player) => player[name]);
    return leader(
      name,
      displayName,
      game.teams[side].id,
      top.number,
      top[name],
    );
  });
}

// All leagues ---------------------------------------------------------------

export function teamStats(game: SampleGame): TeamStats {
  const statsFor = (side: Side): { [key: string]: string } => {
    switch (game.profile) {
      case "hockey":
        return hockeyTeamStats(game, side);
      case "soccer":
        return soccerTeamStats(game, side);
      case "baseball":
        return baseballTeamStats(game, side);
      case "basketball":
        return basketballTeamStats(game, side);
      default:
        return footballTeamStats(game, side);
    }
  };
  return { homeStats: statsFor("home"), awayStats: statsFor("away") };
}

function leadersFor(game: SampleGame, side: Side): StatLeader[] {
  switch (game.profile) {
    case "hockey":
      return hockeyLeaders(game, side);
    case "soccer":
      return soccerLeaders(game, side);
    // The backend has no stat leaders for baseball, only the box score.
    case "baseball":
      return [];
    case "basketball":
      return basketballLeaders(game, side);
    default:
      return footballLeaders(game, side);
  }
}

// Season leaders, shown until a game starts. Seeded by team, so a team has the
// same ones on all its upcoming games. Baseball has none in the backend.
function seasonLeadersFor(game: SampleGame, side: Side): StatLeader[] {
  const { id: teamId, wins, losses, ties } = game.teams[side];
  const random = seededRandom(`${game.league}:${teamId}:season`);
  const played = Math.max(1, wins + losses + (ties ?? 0));
  const total = (min: number, max: number) => random.int(min, max) * played;
  switch (game.profile) {
    case "hockey": {
      const goals = Math.round(played * (0.35 + random.next() * 0.35));
      const assists = Math.round(played * (0.5 + random.next() * 0.5));
      // One star leads the team in all three.
      const star = random.pick(HOCKEY_SKATERS);
      return [
        leader("goals", "Goals", teamId, star, goals),
        leader("assists", "Assists", teamId, star, assists),
        leader("points", "Points", teamId, star, goals + assists),
      ];
    }
    case "soccer": {
      const goals = random.int(6, 21);
      return [
        leader(
          "goals",
          "Goals",
          teamId,
          random.pick(SOCCER_ATTACKERS),
          goals,
          `Matches: ${played}, Goals: ${goals}`,
        ),
        leader(
          "assists",
          "Assists",
          teamId,
          random.pick(SOCCER_ATTACKERS),
          random.int(4, 14),
        ),
      ];
    }
    case "baseball":
      return [];
    case "basketball": {
      const perGame = (
        name: string,
        displayName: string,
        min: number,
        max: number,
      ) => {
        const value = random.int(min * 10, max * 10) / 10;
        const number = random.pick(BASKETBALL_STARTERS);
        return leader(
          `${name}PerGame`,
          displayName,
          teamId,
          number,
          value,
          value.toFixed(1),
        );
      };
      return [
        perGame("points", "Points", 13, 23),
        perGame("rebounds", "Rebounds", 6, 11),
        perGame("assists", "Assists", 3, 8),
      ];
    }
    default: {
      const passing = total(190, 285);
      const rushing = total(48, 96);
      const receiving = total(52, 94);
      return [
        leader(
          "passingYards",
          "Passing Yards",
          teamId,
          FOOTBALL.quarterback,
          passing,
          `${passing} YDS, ${Math.round(passing / 135)} TD, ${random.int(3, 12)} INT`,
        ),
        leader(
          "rushingYards",
          "Rushing Yards",
          teamId,
          FOOTBALL.backs[0],
          rushing,
          `${Math.round(rushing / 4.4)} CAR, ${rushing} YDS, ${random.int(3, 13)} TD`,
        ),
        leader(
          "receivingYards",
          "Receiving Yards",
          teamId,
          FOOTBALL.receivers[0],
          receiving,
          `${Math.round(receiving / 12.5)} REC, ${receiving} YDS, ${random.int(3, 11)} TD`,
        ),
        leader(
          "sacks",
          "Sacks",
          teamId,
          FOOTBALL.defenders[1],
          random.int(5, 15),
        ),
        leader(
          "totalTackles",
          "Tackles",
          teamId,
          FOOTBALL.defenders[0],
          total(6, 9),
        ),
      ];
    }
  }
}

function playersFor(game: SampleGame, side: Side): PlayerStatGroup[] {
  if (game.profile === "baseball") {
    return baseballPlayers(game, side);
  }
  if (game.profile === "basketball") {
    return basketballPlayers(game, side);
  }
  // Hockey and soccer have no player tables in the backend either.
  return game.profile === "football" ? footballPlayers(game, side) : [];
}

export function sampleGameDetails(game: SampleGame): GameDetails {
  if (game.state === "undecided") {
    return {
      gameId: game.id,
      leaders: [],
      seasonLeaders: [],
      scoringPlays: [],
      players: [],
    };
  }

  if (game.state === "upcoming" || game.state === "postponed") {
    const showLineup = game.profile === "baseball" && game.state === "upcoming";
    return {
      gameId: game.id,
      leaders: [],
      seasonLeaders: SIDES.flatMap((side) => seasonLeadersFor(game, side)),
      scoringPlays: [],
      players: showLineup
        ? SIDES.flatMap((side) => baseballLineup(game, side))
        : [],
    };
  }

  const score = { home: 0, away: 0 };
  // Basketball has about 80, so the backend leaves them to the play by play.
  const scoringPlays = game.profile === "basketball" ? [] : game.plays;
  return {
    gameId: game.id,
    leaders: SIDES.flatMap((side) => leadersFor(game, side)),
    seasonLeaders: [],
    scoringPlays: scoringPlays.map((play, index) => {
      score[play.side] += play.points;
      const team = game.teams[play.side];
      // Soccer goals come without a running score, as in the real data.
      const running =
        game.profile === "soccer"
          ? {}
          : { homeScore: score.home, awayScore: score.away };
      return {
        id: `${game.id}${String(index).padStart(3, "0")}`,
        teamId: String(team.id),
        teamName: team.abbreviation,
        displayText: play.text,
        scoringType: play.type,
        period: play.period,
        clock: play.clock,
        ...running,
      };
    }),
    players: SIDES.flatMap((side) => playersFor(game, side)),
  };
}
