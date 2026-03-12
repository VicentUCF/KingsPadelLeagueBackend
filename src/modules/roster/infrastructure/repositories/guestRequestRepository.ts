import type {
  PrismaClient,
  GuestApprovalRequest as PrismaGuestApprovalRequest,
  TeamMembership as PrismaTeamMembership,
} from "@prisma/client";
import {
  RequestStatus as PrismaRequestStatus,
  MembershipStatus as PrismaMembershipStatus,
  MembershipType as PrismaMembershipType,
} from "@prisma/client";
import type { CreateMembershipData, MembershipStatus, MembershipType, TeamMembership } from "../../domain/membership";
import type { GuestApprovalRequest, CreateGuestApprovalRequestData } from "../../domain/guestRequest";
import type { DecisionMeta, RequestStatus } from "../../domain/rosterChange";

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

export interface IGuestRequestRepository {
  create(data: CreateGuestApprovalRequestData): Promise<GuestApprovalRequest>;
  findById(id: string): Promise<GuestApprovalRequest | null>;
  /** A PENDING or APPROVED request blocks a second one for the same team+fixture */
  findPendingOrApprovedByTeamAndFixture(
    teamId: string,
    fixtureId: string
  ): Promise<GuestApprovalRequest | null>;
  findAllByFixture(fixtureId: string): Promise<GuestApprovalRequest[]>;
  /** Atomically approves the request AND creates the guest membership */
  approveAndCreateMembership(
    requestId: string,
    meta: DecisionMeta,
    membershipData: CreateMembershipData
  ): Promise<{ request: GuestApprovalRequest; membership: TeamMembership }>;
  reject(requestId: string, meta: DecisionMeta): Promise<GuestApprovalRequest>;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function requestToDomain(record: PrismaGuestApprovalRequest): GuestApprovalRequest {
  return {
    id: record.id,
    seasonId: record.seasonId,
    fixtureId: record.fixtureId,
    teamId: record.teamId,
    playerId: record.playerId,
    requestedByUserId: record.requestedByUserId,
    justification: record.justification,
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

export class PrismaGuestRequestRepository implements IGuestRequestRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateGuestApprovalRequestData): Promise<GuestApprovalRequest> {
    const record = await this.db.guestApprovalRequest.create({
      data: {
        seasonId: data.seasonId,
        fixtureId: data.fixtureId,
        teamId: data.teamId,
        playerId: data.playerId,
        requestedByUserId: data.requestedByUserId,
        justification: data.justification,
        status: PrismaRequestStatus.PENDING,
      },
    });
    return requestToDomain(record);
  }

  async findById(id: string): Promise<GuestApprovalRequest | null> {
    const record = await this.db.guestApprovalRequest.findUnique({ where: { id } });
    return record ? requestToDomain(record) : null;
  }

  async findPendingOrApprovedByTeamAndFixture(
    teamId: string,
    fixtureId: string
  ): Promise<GuestApprovalRequest | null> {
    const record = await this.db.guestApprovalRequest.findFirst({
      where: {
        teamId,
        fixtureId,
        status: { in: [PrismaRequestStatus.PENDING, PrismaRequestStatus.APPROVED] },
      },
    });
    return record ? requestToDomain(record) : null;
  }

  async findAllByFixture(fixtureId: string): Promise<GuestApprovalRequest[]> {
    const records = await this.db.guestApprovalRequest.findMany({
      where: { fixtureId },
      orderBy: { createdAt: "desc" },
    });
    return records.map(requestToDomain);
  }

  async approveAndCreateMembership(
    requestId: string,
    meta: DecisionMeta,
    membershipData: CreateMembershipData
  ): Promise<{ request: GuestApprovalRequest; membership: TeamMembership }> {
    const [updatedRequest, createdMembership] = await this.db.$transaction([
      this.db.guestApprovalRequest.update({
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

  async reject(requestId: string, meta: DecisionMeta): Promise<GuestApprovalRequest> {
    const record = await this.db.guestApprovalRequest.update({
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
