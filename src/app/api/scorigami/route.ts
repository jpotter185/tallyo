import { NextResponse } from "next/server";
import { getLeagueConfigById, parseLeagueId } from "@/lib/leagues/leagueConfig";
import { addFinalScores } from "@/lib/scorigami/games";
import {
  LAST_SEASON,
  NEWER_SCORES,
  OLDER_SCORES,
} from "@/lib/scorigami/pastScores.generated";
import { CurrentContext, Game } from "@/types/api-contract";
import { passthroughError, proxyBackend } from "@/app/api/_lib/backendProxy";

// The preseason (1) doesn't count.
const SEASON_TYPES = ["2", "3"];
// The backend's largest page. A regular season has 272 games.
const MAX_GAMES = "300";

const throughLastSeason = {
  ...Object.fromEntries(
    Object.entries(OLDER_SCORES).flatMap(([loser, winners]) =>
      winners.split(" ").map((winner) => [`${winner}-${loser}`, ""]),
    ),
  ),
  ...NEWER_SCORES,
};

// Every final score the league has had, with the game that had it first. The
// seasons after the stored ones come from the backend, so a score counts as soon
// as its game is final.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const league = parseLeagueId(searchParams.get("league"));
  if (!league || !getLeagueConfigById(league)?.showsScorigami) {
    return new Response("Bad request: Invalid league", { status: 400 });
  }

  const context = await proxyBackend("/api/v1/games/context", {
    params: { league },
  });
  if (!context.ok) {
    return passthroughError(context);
  }
  const { year } = (await context.json()) as CurrentContext;
  const seasons = Array.from(
    { length: Math.max(0, year - LAST_SEASON) },
    (_, index) => String(LAST_SEASON + 1 + index),
  );
  const responses = await Promise.all(
    seasons.flatMap((season) =>
      SEASON_TYPES.map((seasonType) =>
        proxyBackend("/api/v1/games", {
          params: { league, year: season, seasonType, size: MAX_GAMES },
        }),
      ),
    ),
  );
  // Without one of these, a score that has happened would pass for new. That's
  // also why an answer without games in it has to fail below.
  const failed = responses.find((response) => !response.ok);
  if (failed) {
    return passthroughError(failed);
  }
  const pages: { content: Game[] }[] = await Promise.all(
    responses.map((response) => response.json()),
  );
  const firstGames = addFinalScores(
    throughLastSeason,
    pages.flatMap(({ content }) => content),
  );
  return NextResponse.json(firstGames, {
    // Shared by everyone watching, so the backend gets this once a minute.
    headers: {
      "cache-control": "public, s-maxage=60, stale-while-revalidate=60",
    },
  });
}
