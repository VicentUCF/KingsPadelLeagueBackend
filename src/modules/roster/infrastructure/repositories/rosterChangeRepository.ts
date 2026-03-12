import type {
  PrismaClient,
  RosterChangeRequest as PrismaRosterChangeRequest,
  TeamMembership as PrismaTeamMembership,
} from "@prisma/client";
import {
  RequestStatus as PrismaRequestStatus,
  RosterChangeActionType as PrismaRosterChangeActionType,
  MembershipStatus as PrismaMembershipStatus,
  MembershipType as PrismaMembershipType,
} from "@prisma/client";
import type { CreateMembershipData, MembershipStatus, MembershipType, TeamMembership } from "../../domain/membership";
import type {
  CreateRosterChangeData,
  DecisionMeta,
  RequestStatus,
  RosterChangeActionType,
  RosterChangeRequest,
} from "../../domain/rosterChange";

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

export interface IRosterChangeRepository {
  create(data: CreateRosterChangeData): Promise<RosterChangeRequest>;
  findById(id: string): Promise<RosterChangeRequest | null>;
  findPendingByPlayerAndTeam(
    playerId: string,
    teamId: string,
    actionType: RosterChangeActionType
  ): Promise<RosterChangeRequest | null>;
  findAllByTeamAndSeason(teamId: string, seasonId: string): Promise<RosterChangeRequest[]>;
  /** Atomically approves the request AND creates the membership (for ADD_REGULAR) */
  approveAndCreateMembership(
    requestId: string,
    meta: DecisionMeta,
    membershipData: CreateMembershipData
  ): Promise<{ request: RosterChangeRequest; membership: TeamMembership }>;
  /** Atomically approves the request AND removes the membership (for REMOVE_REGULAR) */
  approveAndRemoveMembership(
    requestId: string,
    membershipId: string,
    effectiveTo: Date,
    meta: DecisionMeta
  ): Promise<{ request: RosterChangeRequest; membership: TeamMembership }>;
  reject(requestId: string, meta: DecisionMeta): Promise<RosterChangeRequest>;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function requestToDomain(record: PrismaRosterChangeRequest): RosterChangeRequest {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    playerId: record.playerId,
    actionType: record.actionType as RosterChangeActionType,
    requestedByUserId: record.requestedByUserId,
    justification: record.justification,
    effectiveFrom: record.effectiveFrom,
    status: record.status as RequestStatus,
    decidedByUserId: record.decidedByUserId,
    decidedAt: record.decidedAt,
    decisionNotes: record.decisionNotes,
    canceledAt: record.canceledAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function membershipToDomain(record: PrismaTeamMembership): TeamMembership {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    playerId: record.playerId,
    fixtureId: record.fixtureId,
    type: record.type as MembershipType,
    status: record.status as MembershipStatus,
    effectiveFrom: record.effectiveFrom,
    effectiveTo: record.effectiveTo,
    approvedByUserId: record.approvedByUserId,
    approvalNotes: record.approvalNotes,
    removedAt: record.removedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaRosterChangeRepository implements IRosterChangeRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateRosterChangeData): Promise<RosterChangeRequest> {
    const record = await this.db.rosterChangeRequest.create({
      data: {
        seasonId: data.seasonId,
        teamId: data.teamId,
        playerId: data.playerId,
        actionType: data.actionType as PrismaRosterChangeActionType,
        requestedByUserId: data.requestedByUserId,
        justification: data.justification,
        effectiveFrom: data.effectiveFrom,
        status: PrismaRequestStatus.PENDING,
      },
    });
    return requestToDomain(record);
  }

  async findById(id: string): Promise<RosterChangeRequest | null> {
    const record = await this.db.rosterChangeRequest.findUnique({ where: { id } });
    return record ? requestToDomain(record) : null;
  }

  async findPendingByPlayerAndTeam(
    playerId: string,
    teamId: string,
    actionType: RosterChangeActionType
  ): Promise<RosterChangeRequest | null> {
    const record = await this.db.rosterChangeRequest.findFirst({
      where: {
        playerId,
        teamId,
        actionType: actionType as PrismaRosterChangeActionType,
        status: PrismaRequestStatus.PENDING,
      },
    });
    return record ? requestToDomain(record) : null;
  }

  async findAllByTeamAndSeason(
    teamId: string,
    seasonId: string
  ): Promise<RosterChangeRequest[]> {
    const records = await this.db.rosterChangeRequest.findMany({
      where: { teamId, seasonId },
      orderBy: { createdAt: "desc" },
    });
    return records.map(requestToDomain);
  }

  async approveAndCreateMembership(
    requestId: string,
    meta: DecisionMeta,
    membershipData: CreateMembershipData
  ): Promise<{ request: RosterChangeRequest; membership: TeamMembership }> {
    const [updatedRequest, createdMembership] = await this.db.$transaction([
      this.db.rosterChangeRequest.update({
        where: { id: requestId },
        data: {
          status: PrismaRequestStatus.APPROVED,
          decidedByUserId: meta.decidedByUserId,
          decidedAt: meta.decidedAt,
          decisionNotes: meta.decisionNotes ?? null,
        },
      }),
      this.db.teamMembership.create({
        data: {
          seasonId: membershipData.seasonId,
          teamId: membershipData.teamId,
          playerId: membershipData.playerId,
          fixtureId: membershipData.fixtureId ?? null,
          type: membershipData.type as PrismaMembershipType,
          status: membershipData.status as PrismaMembershipStatus,
          effectiveFrom: membershipData.effectiveFrom,
          effectiveTo: membershipData.effectiveTo ?? null,
          approvedByUserId: membershipData.approvedByUserId ?? null,
          approvalNotes: membershipData.approvalNotes ?? null,
        },
      }),
    ]);
    return {
      request: requestToDomain(updatedRequest),
      membership: membershipToDomain(createdMembership),
    };
  }

  async approveAndRemoveMembership(
    requestId: string,
    membershipId: string,
    effectiveTo: Date,
    meta: DecisionMeta
  ): Promise<{ request: RosterChangeRequest; membership: TeamMembership }> {
    const [updatedRequest, updatedMembership] = await this.db.$transaction([
      this.db.rosterChangeRequest.update({
        where: { id: requestId },
        data: {
          status: PrismaRequestStatus.APPROVED,
          decidedByUserId: meta.decidedByUserId,
          decidedAt: meta.decidedAt,
          decisionNotes: meta.decisionNotes ?? null,
        },
      }),
      this.db.teamMembership.update({
        where: { id: membershipId },
        data: {
          status: PrismaMembershipStatus.REMOVED,
          effectiveTo,
          removedAt: meta.decidedAt,
        },
      }),
    ]);
    return {
      request: requestToDomain(updatedRequest),
      membership: membershipToDomain(updatedMembership),
    };
  }

  async reject(requestId: string, meta: DecisionMeta): Promise<RosterChangeRequest> {
    const record = await this.db.rosterChangeRequest.update({
      where: { id: requestId },
      data: {
        status: PrismaRequestStatus.REJECTED,
        decidedByUserId: meta.decidedByUserId,
        decidedAt: meta.decidedAt,
        decisionNotes: meta.decisionNotes ?? null,
      },
    });
    return requestToDomain(record);
  }
}
