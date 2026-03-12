import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IPairMatchRepository } from "../../infrastructure/repositories/pairMatchRepository";
import type { ISanctionRepository } from "../../infrastructure/repositories/sanctionRepository";
import type { IStandingsRepository } from "../../infrastructure/repositories/standingsRepository";
import type { SeasonStandingsSnapshot } from "../../domain/standingsSnapshot";

type TeamStats = {
  teamId: string;
  seasonId: string;
  matchesPlayed: number;
  points: number;
  gamesFor: number;
  gamesAgainst: number;
  sanctionsDelta: number;
};

export async function recalculateStandingsSnapshot(
  fixtureRepo: IFixtureRepository,
  pairMatchRepo: IPairMatchRepository,
  sanctionRepo: ISanctionRepository,
  standingsRepo: IStandingsRepository,
  input: { seasonId: string }
): Promise<SeasonStandingsSnapshot[]> {
  const { seasonId } = input;

  // Fetch all PLAYED fixtures
  const fixtures = await fixtureRepo.findAllPlayedBySeason(seasonId);

  if (fixtures.length === 0) {
    return standingsRepo.findAllBySeason(seasonId);
  }

  // Fetch all pair matches for those fixtures
  const fixtureIds = fixtures.map((f) => f.id);
  const pairMatches = await pairMatchRepo.findAllByFixtureIds(fixtureIds);

  // Fetch all active (non-reversed) sanctions
  const sanctions = await sanctionRepo.findAllActiveBySeason(seasonId);

  // Build stats map
  const statsMap = new Map<string, TeamStats>();

  const getOrCreate = (teamId: string): TeamStats => {
    if (!statsMap.has(teamId)) {
      statsMap.set(teamId, {
        teamId,
        seasonId,
        matchesPlayed: 0,
        points: 0,
        gamesFor: 0,
        gamesAgainst: 0,
        sanctionsDelta: 0,
      });
    }
    return statsMap.get(teamId)!;
  };

  // Accumulate fixture-level stats
  for (const fixture of fixtures) {
    const home = getOrCreate(fixture.homeTeamId);
    const away = getOrCreate(fixture.awayTeamId);

    home.matchesPlayed += 1;
    away.matchesPlayed += 1;

    home.points += fixture.homePointsAwarded ?? 0;
    away.points += fixture.awayPointsAwarded ?? 0;
  }

  // Accumulate game-level stats from pair matches
  for (const pm of pairMatches) {
    // To know which team is home/away we need the fixture
    const fixture = fixtures.find((f) => f.id === pm.fixtureId);
    if (fixture === undefined) continue;
    if (pm.homeGamesWon === null || pm.awayGamesWon === null) continue;

    const home = getOrCreate(fixture.homeTeamId);
    const away = getOrCreate(fixture.awayTeamId);

    home.gamesFor += pm.homeGamesWon;
    home.gamesAgainst += pm.awayGamesWon;
    away.gamesFor += pm.awayGamesWon;
    away.gamesAgainst += pm.homeGamesWon;
  }

  // Accumulate sanctions
  for (const sanction of sanctions) {
    const stats = getOrCreate(sanction.teamId);
    stats.sanctionsDelta += sanction.pointsDelta;
  }

  // Sort: points desc → gameDifference desc → gamesFor desc
  const sorted = Array.from(statsMap.values()).sort((a, b) => {
    const pointsDiff =
      (b.points + b.sanctionsDelta) - (a.points + a.sanctionsDelta);
    if (pointsDiff !== 0) return pointsDiff;

    const diffA = a.gamesFor - a.gamesAgainst;
    const diffB = b.gamesFor - b.gamesAgainst;
    if (diffB !== diffA) return diffB - diffA;

    return b.gamesFor - a.gamesFor;
  });

  const recalculatedAt = new Date();
  const snapshots = sorted.map((s, idx) => ({
    seasonId: s.seasonId,
    teamId: s.teamId,
    matchesPlayed: s.matchesPlayed,
    points: s.points,
    gameDifference: s.gamesFor - s.gamesAgainst,
    gamesFor: s.gamesFor,
    gamesAgainst: s.gamesAgainst,
    sanctionsDelta: s.sanctionsDelta,
    rank: idx + 1,
    recalculatedAt,
  }));

  return standingsRepo.upsertAll(snapshots);
}
