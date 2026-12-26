// Stands in for the backend in Vercel previews: answers the same paths with
// the same shapes, so the routes in src/app/api run unchanged. enabled.ts
// decides when it's used.
import { ApiError, Game } from "@/types/api-contract";
import { getFallbackLeagueMetadata } from "@/lib/leagues/leagueConfig";
import { sampleGameDetails } from "./boxScores";
import { decodeGameId, sampleGame } from "./games";
import {
  isSampleLeague,
  isWeeklyLeague,
  sampleContext,
  sampleCurrentGames,
  sampleGameDates,
  sampleGamesInWeek,
  sampleGamesOnDate,
} from "./schedule";
import { sampleStandings } from "./standings";

type Params = Record<string, string | null | undefined>;

const DETAILS_PATH = /^\/api\/v1\/games\/(\d+)\/details$/;

function errorResponse(status: number, error: ApiError): Response {
  return Response.json(error, { status });
}

// The backend's paged envelope, always as a single page.
function gamesPage(content: Game[]) {
  return {
    content,
    page: 0,
    size: 100,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
  };
}

export function sampleBackendResponse(
  path: string,
  params: Params = {},
): Response {
  if (path === "/api/v1/leagues") {
    return Response.json(getFallbackLeagueMetadata());
  }

  const detailsId = DETAILS_PATH.exec(path)?.[1];
  if (detailsId) {
    const key = decodeGameId(detailsId);
    return key
      ? Response.json(sampleGameDetails(sampleGame(key)))
      : errorResponse(404, {
          code: "NOT_FOUND",
          message: `No sample game ${detailsId}`,
        });
  }

  const league = params.league ?? "";
  if (!isSampleLeague(league)) {
    return errorResponse(400, {
      code: "INVALID_REQUEST",
      message: `No sample data for league "${league}"`,
    });
  }
  const now = new Date();
  const timeZone = params.timezone ?? "";

  switch (path) {
    case "/api/v1/standings":
      return Response.json(sampleStandings(league));
    case "/api/v1/games/context":
      return Response.json(sampleContext(league, now, timeZone));
    case "/api/v1/games/dates":
      return Response.json(sampleGameDates(league, now, timeZone));
    case "/api/v1/games/current":
      return Response.json(
        gamesPage(sampleCurrentGames(league, now, timeZone)),
      );
    case "/api/v1/games": {
      const current = sampleContext(league, now, timeZone);
      return Response.json(
        gamesPage(
          isWeeklyLeague(league)
            ? sampleGamesInWeek(
                league,
                {
                  year: Number(params.year) || current.year,
                  seasonType: Number(params.seasonType) || current.seasonType,
                  week: Number(params.week) || current.week,
                },
                now,
                timeZone,
              )
            : sampleGamesOnDate(
                league,
                params.date || current.date,
                now,
                timeZone,
              ),
        ),
      );
    }
    default:
      return errorResponse(404, {
        code: "NOT_FOUND",
        message: `No sample data for ${path}. Add it in src/lib/sampleData.`,
      });
  }
}
