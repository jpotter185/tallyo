import SportPage from "@/components/SportPage";
import { parseLeagueId } from "@/lib/leagues/leagueConfig";
import { notFound } from "next/navigation";

interface LeaguePageProps {
  params: Promise<{
    league: string;
  }>;
  searchParams: Promise<{ games?: string | string[] }>;
}

export default async function LeaguePage({
  params,
  searchParams,
}: LeaguePageProps) {
  const { league: leagueParam } = await params;
  const league = parseLeagueId(leagueParam);
  if (!league) {
    notFound();
  }
  // The dashboard's link to the games it leaves out.
  const opensOnAllGames = (await searchParams).games === "all";
  return <SportPage league={league} opensOnAllGames={opensOnAllGames} />;
}
