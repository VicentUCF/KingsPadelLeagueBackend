-- CreateEnum
CREATE TYPE "GlobalUserRole" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "SeasonStatus" AS ENUM ('DRAFT', 'ACTIVE', 'FINISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TeamRole" AS ENUM ('PRESIDENT', 'DELEGATE');

-- CreateEnum
CREATE TYPE "MembershipType" AS ENUM ('REGULAR', 'GUEST');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'ENDED', 'REMOVED');

-- CreateEnum
CREATE TYPE "MatchdayStage" AS ENUM ('REGULAR', 'PLAY_IN', 'SEMIFINAL', 'FINAL');

-- CreateEnum
CREATE TYPE "MatchdayStatus" AS ENUM ('DRAFT', 'OPEN', 'IN_PROGRESS', 'CLOSED');

-- CreateEnum
CREATE TYPE "FixtureStatus" AS ENUM ('SCHEDULED', 'READY', 'IN_PROGRESS', 'PLAYED', 'FORFEIT', 'CANCELED');

-- CreateEnum
CREATE TYPE "LineupStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'LOCKED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "PairType" AS ENUM ('PAIR_ONE', 'PAIR_TWO');

-- CreateEnum
CREATE TYPE "PairMatchStatus" AS ENUM ('SCHEDULED', 'PLAYED', 'FORFEIT', 'CANCELED');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELED');

-- CreateEnum
CREATE TYPE "RosterChangeActionType" AS ENUM ('ADD_REGULAR', 'REMOVE_REGULAR');

-- CreateEnum
CREATE TYPE "SanctionType" AS ENUM ('LATE_LINEUP', 'ADMIN_DECISION');

-- CreateEnum
CREATE TYPE "MvpElectionStatus" AS ENUM ('DRAFT', 'NOMINATIONS_OPEN', 'INTERNAL_VOTING_OPEN', 'PUBLIC_VOTING_OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "VoteType" AS ENUM ('INTERNAL', 'PUBLIC');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserGlobalRole" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "GlobalUserRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserGlobalRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "nickName" TEXT,
    "fullName" TEXT,
    "profileImageUrl" TEXT,
    "birthDate" TIMESTAMP(3),
    "dominantSide" TEXT,
    "bio" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Season" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "status" "SeasonStatus" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Season_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "primaryColor" TEXT,
    "secondaryColor" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamRoleAssignment" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "TeamRole" NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamRoleAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMembership" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "fixtureId" TEXT,
    "type" "MembershipType" NOT NULL,
    "status" "MembershipStatus" NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "approvedByUserId" TEXT,
    "approvalNotes" TEXT,
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Matchday" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "stage" "MatchdayStage" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "lineupDeadlineAt" TIMESTAMP(3) NOT NULL,
    "lineupsPublishAt" TIMESTAMP(3) NOT NULL,
    "scheduledDate" TIMESTAMP(3) NOT NULL,
    "status" "MatchdayStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "Matchday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fixture" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchdayId" TEXT NOT NULL,
    "stage" "MatchdayStage" NOT NULL,
    "homeTeamId" TEXT NOT NULL,
    "awayTeamId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "playedAt" TIMESTAMP(3),
    "status" "FixtureStatus" NOT NULL,
    "homePointsAwarded" INTEGER,
    "awayPointsAwarded" INTEGER,
    "winnerTeamId" TEXT,
    "loserTeamId" TEXT,
    "isForfeit" BOOLEAN NOT NULL DEFAULT false,
    "forfeitReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "canceledAt" TIMESTAMP(3),

    CONSTRAINT "Fixture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lineup" (
    "id" TEXT NOT NULL,
    "fixtureId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "submittedByUserId" TEXT NOT NULL,
    "lastModifiedByUserId" TEXT,
    "submittedAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "status" "LineupStatus" NOT NULL,
    "isAdminOverride" BOOLEAN NOT NULL DEFAULT false,
    "overrideReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lineup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineupPair" (
    "id" TEXT NOT NULL,
    "lineupId" TEXT NOT NULL,
    "pairType" "PairType" NOT NULL,
    "playerOneId" TEXT NOT NULL,
    "playerTwoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineupPair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PairMatch" (
    "id" TEXT NOT NULL,
    "fixtureId" TEXT NOT NULL,
    "pairType" "PairType" NOT NULL,
    "homeLineupPairId" TEXT NOT NULL,
    "awayLineupPairId" TEXT NOT NULL,
    "pointsValue" INTEGER NOT NULL,
    "status" "PairMatchStatus" NOT NULL,
    "homeSetsWon" INTEGER,
    "awaySetsWon" INTEGER,
    "homeGamesWon" INTEGER,
    "awayGamesWon" INTEGER,
    "winnerTeamId" TEXT,
    "loserTeamId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PairMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeasonStandingsSnapshot" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "matchesPlayed" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "gameDifference" INTEGER NOT NULL DEFAULT 0,
    "gamesFor" INTEGER NOT NULL DEFAULT 0,
    "gamesAgainst" INTEGER NOT NULL DEFAULT 0,
    "sanctionsDelta" INTEGER NOT NULL DEFAULT 0,
    "rank" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "recalculatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonStandingsSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RosterChangeRequest" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "actionType" "RosterChangeActionType" NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "status" "RequestStatus" NOT NULL,
    "decidedByUserId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNotes" TEXT,
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RosterChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestApprovalRequest" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "fixtureId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL,
    "decidedByUserId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNotes" TEXT,
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sanction" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "fixtureId" TEXT,
    "matchdayId" TEXT,
    "type" "SanctionType" NOT NULL,
    "pointsDelta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "appliedByUserId" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL,
    "reversedAt" TIMESTAMP(3),
    "reversedByUserId" TEXT,
    "reversalReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sanction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpElection" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchdayId" TEXT NOT NULL,
    "internalVotingOpensAt" TIMESTAMP(3) NOT NULL,
    "internalVotingClosesAt" TIMESTAMP(3) NOT NULL,
    "publicVotingOpensAt" TIMESTAMP(3) NOT NULL,
    "publicVotingClosesAt" TIMESTAMP(3) NOT NULL,
    "status" "MvpElectionStatus" NOT NULL,
    "winnerPlayerId" TEXT,
    "closedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MvpElection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpNomination" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchdayId" TEXT NOT NULL,
    "mvpElectionId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "nominatedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MvpNomination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpVote" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchdayId" TEXT NOT NULL,
    "mvpElectionId" TEXT NOT NULL,
    "voterUserId" TEXT NOT NULL,
    "votedPlayerId" TEXT NOT NULL,
    "sourceTeamId" TEXT,
    "voteType" "VoteType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MvpVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE INDEX "UserGlobalRole_role_idx" ON "UserGlobalRole"("role");

-- CreateIndex
CREATE UNIQUE INDEX "UserGlobalRole_userId_role_key" ON "UserGlobalRole"("userId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "Player_userId_key" ON "Player"("userId");

-- CreateIndex
CREATE INDEX "Player_isActive_idx" ON "Player"("isActive");

-- CreateIndex
CREATE INDEX "Player_lastName_firstName_idx" ON "Player"("lastName", "firstName");

-- CreateIndex
CREATE UNIQUE INDEX "Season_slug_key" ON "Season"("slug");

-- CreateIndex
CREATE INDEX "Season_status_idx" ON "Season"("status");

-- CreateIndex
CREATE INDEX "Season_year_idx" ON "Season"("year");

-- CreateIndex
CREATE INDEX "Team_seasonId_isActive_idx" ON "Team"("seasonId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Team_seasonId_name_key" ON "Team"("seasonId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Team_seasonId_slug_key" ON "Team"("seasonId", "slug");

-- CreateIndex
CREATE INDEX "TeamRoleAssignment_seasonId_teamId_role_idx" ON "TeamRoleAssignment"("seasonId", "teamId", "role");

-- CreateIndex
CREATE INDEX "TeamRoleAssignment_userId_role_idx" ON "TeamRoleAssignment"("userId", "role");

-- CreateIndex
CREATE INDEX "TeamRoleAssignment_effectiveFrom_effectiveTo_idx" ON "TeamRoleAssignment"("effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "TeamMembership_seasonId_teamId_status_idx" ON "TeamMembership"("seasonId", "teamId", "status");

-- CreateIndex
CREATE INDEX "TeamMembership_playerId_seasonId_idx" ON "TeamMembership"("playerId", "seasonId");

-- CreateIndex
CREATE INDEX "TeamMembership_type_status_idx" ON "TeamMembership"("type", "status");

-- CreateIndex
CREATE INDEX "TeamMembership_fixtureId_idx" ON "TeamMembership"("fixtureId");

-- CreateIndex
CREATE INDEX "TeamMembership_effectiveFrom_effectiveTo_idx" ON "TeamMembership"("effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "Matchday_seasonId_stage_status_idx" ON "Matchday"("seasonId", "stage", "status");

-- CreateIndex
CREATE INDEX "Matchday_scheduledDate_idx" ON "Matchday"("scheduledDate");

-- CreateIndex
CREATE UNIQUE INDEX "Matchday_seasonId_number_stage_key" ON "Matchday"("seasonId", "number", "stage");

-- CreateIndex
CREATE INDEX "Fixture_seasonId_matchdayId_status_idx" ON "Fixture"("seasonId", "matchdayId", "status");

-- CreateIndex
CREATE INDEX "Fixture_homeTeamId_idx" ON "Fixture"("homeTeamId");

-- CreateIndex
CREATE INDEX "Fixture_awayTeamId_idx" ON "Fixture"("awayTeamId");

-- CreateIndex
CREATE INDEX "Fixture_scheduledAt_idx" ON "Fixture"("scheduledAt");

-- CreateIndex
CREATE INDEX "Lineup_fixtureId_status_idx" ON "Lineup"("fixtureId", "status");

-- CreateIndex
CREATE INDEX "Lineup_teamId_idx" ON "Lineup"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "Lineup_fixtureId_teamId_key" ON "Lineup"("fixtureId", "teamId");

-- CreateIndex
CREATE INDEX "LineupPair_playerOneId_idx" ON "LineupPair"("playerOneId");

-- CreateIndex
CREATE INDEX "LineupPair_playerTwoId_idx" ON "LineupPair"("playerTwoId");

-- CreateIndex
CREATE UNIQUE INDEX "LineupPair_lineupId_pairType_key" ON "LineupPair"("lineupId", "pairType");

-- CreateIndex
CREATE INDEX "PairMatch_fixtureId_status_idx" ON "PairMatch"("fixtureId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PairMatch_fixtureId_pairType_key" ON "PairMatch"("fixtureId", "pairType");

-- CreateIndex
CREATE INDEX "SeasonStandingsSnapshot_seasonId_rank_idx" ON "SeasonStandingsSnapshot"("seasonId", "rank");

-- CreateIndex
CREATE INDEX "SeasonStandingsSnapshot_seasonId_points_gameDifference_game_idx" ON "SeasonStandingsSnapshot"("seasonId", "points", "gameDifference", "gamesFor");

-- CreateIndex
CREATE UNIQUE INDEX "SeasonStandingsSnapshot_seasonId_teamId_key" ON "SeasonStandingsSnapshot"("seasonId", "teamId");

-- CreateIndex
CREATE INDEX "RosterChangeRequest_seasonId_teamId_status_idx" ON "RosterChangeRequest"("seasonId", "teamId", "status");

-- CreateIndex
CREATE INDEX "RosterChangeRequest_playerId_actionType_idx" ON "RosterChangeRequest"("playerId", "actionType");

-- CreateIndex
CREATE INDEX "RosterChangeRequest_effectiveFrom_idx" ON "RosterChangeRequest"("effectiveFrom");

-- CreateIndex
CREATE INDEX "GuestApprovalRequest_seasonId_fixtureId_teamId_status_idx" ON "GuestApprovalRequest"("seasonId", "fixtureId", "teamId", "status");

-- CreateIndex
CREATE INDEX "GuestApprovalRequest_playerId_idx" ON "GuestApprovalRequest"("playerId");

-- CreateIndex
CREATE INDEX "Sanction_seasonId_teamId_idx" ON "Sanction"("seasonId", "teamId");

-- CreateIndex
CREATE INDEX "Sanction_fixtureId_idx" ON "Sanction"("fixtureId");

-- CreateIndex
CREATE INDEX "Sanction_matchdayId_idx" ON "Sanction"("matchdayId");

-- CreateIndex
CREATE UNIQUE INDEX "Sanction_seasonId_dedupeKey_key" ON "Sanction"("seasonId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "MvpElection_matchdayId_key" ON "MvpElection"("matchdayId");

-- CreateIndex
CREATE INDEX "MvpElection_seasonId_status_idx" ON "MvpElection"("seasonId", "status");

-- CreateIndex
CREATE INDEX "MvpNomination_seasonId_matchdayId_idx" ON "MvpNomination"("seasonId", "matchdayId");

-- CreateIndex
CREATE INDEX "MvpNomination_playerId_idx" ON "MvpNomination"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "MvpNomination_matchdayId_teamId_key" ON "MvpNomination"("matchdayId", "teamId");

-- CreateIndex
CREATE INDEX "MvpVote_seasonId_matchdayId_voteType_idx" ON "MvpVote"("seasonId", "matchdayId", "voteType");

-- CreateIndex
CREATE INDEX "MvpVote_votedPlayerId_idx" ON "MvpVote"("votedPlayerId");

-- CreateIndex
CREATE INDEX "MvpVote_voterUserId_idx" ON "MvpVote"("voterUserId");

-- AddForeignKey
ALTER TABLE "UserGlobalRole" ADD CONSTRAINT "UserGlobalRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamRoleAssignment" ADD CONSTRAINT "TeamRoleAssignment_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamRoleAssignment" ADD CONSTRAINT "TeamRoleAssignment_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamRoleAssignment" ADD CONSTRAINT "TeamRoleAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "Fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Matchday" ADD CONSTRAINT "Matchday_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_matchdayId_fkey" FOREIGN KEY ("matchdayId") REFERENCES "Matchday"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_homeTeamId_fkey" FOREIGN KEY ("homeTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_awayTeamId_fkey" FOREIGN KEY ("awayTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_winnerTeamId_fkey" FOREIGN KEY ("winnerTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fixture" ADD CONSTRAINT "Fixture_loserTeamId_fkey" FOREIGN KEY ("loserTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lineup" ADD CONSTRAINT "Lineup_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "Fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lineup" ADD CONSTRAINT "Lineup_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lineup" ADD CONSTRAINT "Lineup_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lineup" ADD CONSTRAINT "Lineup_lastModifiedByUserId_fkey" FOREIGN KEY ("lastModifiedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupPair" ADD CONSTRAINT "LineupPair_lineupId_fkey" FOREIGN KEY ("lineupId") REFERENCES "Lineup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupPair" ADD CONSTRAINT "LineupPair_playerOneId_fkey" FOREIGN KEY ("playerOneId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupPair" ADD CONSTRAINT "LineupPair_playerTwoId_fkey" FOREIGN KEY ("playerTwoId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairMatch" ADD CONSTRAINT "PairMatch_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "Fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairMatch" ADD CONSTRAINT "PairMatch_homeLineupPairId_fkey" FOREIGN KEY ("homeLineupPairId") REFERENCES "LineupPair"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairMatch" ADD CONSTRAINT "PairMatch_awayLineupPairId_fkey" FOREIGN KEY ("awayLineupPairId") REFERENCES "LineupPair"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonStandingsSnapshot" ADD CONSTRAINT "SeasonStandingsSnapshot_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonStandingsSnapshot" ADD CONSTRAINT "SeasonStandingsSnapshot_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterChangeRequest" ADD CONSTRAINT "RosterChangeRequest_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterChangeRequest" ADD CONSTRAINT "RosterChangeRequest_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterChangeRequest" ADD CONSTRAINT "RosterChangeRequest_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterChangeRequest" ADD CONSTRAINT "RosterChangeRequest_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterChangeRequest" ADD CONSTRAINT "RosterChangeRequest_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "Fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestApprovalRequest" ADD CONSTRAINT "GuestApprovalRequest_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "Fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_matchdayId_fkey" FOREIGN KEY ("matchdayId") REFERENCES "Matchday"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_appliedByUserId_fkey" FOREIGN KEY ("appliedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sanction" ADD CONSTRAINT "Sanction_reversedByUserId_fkey" FOREIGN KEY ("reversedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpElection" ADD CONSTRAINT "MvpElection_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpElection" ADD CONSTRAINT "MvpElection_matchdayId_fkey" FOREIGN KEY ("matchdayId") REFERENCES "Matchday"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpElection" ADD CONSTRAINT "MvpElection_winnerPlayerId_fkey" FOREIGN KEY ("winnerPlayerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_matchdayId_fkey" FOREIGN KEY ("matchdayId") REFERENCES "Matchday"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_mvpElectionId_fkey" FOREIGN KEY ("mvpElectionId") REFERENCES "MvpElection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_nominatedByUserId_fkey" FOREIGN KEY ("nominatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_matchdayId_fkey" FOREIGN KEY ("matchdayId") REFERENCES "Matchday"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_mvpElectionId_fkey" FOREIGN KEY ("mvpElectionId") REFERENCES "MvpElection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_voterUserId_fkey" FOREIGN KEY ("voterUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_votedPlayerId_fkey" FOREIGN KEY ("votedPlayerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_sourceTeamId_fkey" FOREIGN KEY ("sourceTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
