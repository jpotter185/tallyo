import { NextResponse } from "next/server";
import { parseLeagueId } from "@/lib/leagues/leagueConfig";
import {
  jsonBody,
  passthroughError,
  proxyBackend,
} from "@/app/api/_lib/backendProxy";

// Room for a whole college week, so filtering one can't miss games. The backend
// stops at 100 by itself, and the opening weeks come close to that.
const MAX_GAMES = "300";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const league = parseLeagueId(searchParams.get("league"));
  if (!league) {
    return new Response("Bad request: Invalid league", { status: 400 });
  }

  const response = await proxyBackend("/api/v1/games", {
    params: {
      league,
      year: searchParams.get("year"),
      seasonType: searchParams.get("seasonType"),
      week: searchParams.get("week"),
      date: searchParams.get("date"),
      timezone: searchParams.get("timezone"),
      size: MAX_GAMES,
    },
  });

  if (!response.ok) {
    return passthroughError(response);
  }
  const body = await jsonBody<{ content?: unknown[] }>(response, {});
  return NextResponse.json(body.content ?? []);
}
