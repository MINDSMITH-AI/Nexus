import { Inject, Injectable } from "@nestjs/common";
import { conflict } from "../../../shared/domain/errors.js";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { OrganizationRepository, SessionRepository, UserRepository } from "../domain/ports.js";
import type { MemberRole, Membership, Organization } from "../domain/organization.js";
import type { NewSession, Session } from "../domain/session.js";
import type { NewUser, User } from "../domain/user.js";

const isUniqueViolation = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && e.code === "P2002";

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: NewUser): Promise<User> {
    try {
      return await this.prisma.client.user.create({ data: input });
    } catch (e) {
      if (isUniqueViolation(e)) throw conflict("A user with this email already exists", { field: "email" });
      throw e;
    }
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.client.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.client.user.findUnique({ where: { email } });
  }
}

type MembershipRow = { userId: string; role: string; joinedAt: Date };
type OrganizationRow = { id: string; name: string; memberships: MembershipRow[] };

const toMembership = (m: MembershipRow): Membership => ({
  userId: m.userId,
  role: m.role as MemberRole, // the memberships_role_valid CHECK guarantees it
  joinedAt: m.joinedAt,
});
const toOrganization = (o: OrganizationRow): Organization => ({
  id: o.id,
  name: o.name,
  memberships: o.memberships.map(toMembership),
});
const WITH_MEMBERS = { memberships: { orderBy: { joinedAt: "asc" as const } } };

@Injectable()
export class PrismaOrganizationRepository implements OrganizationRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(org: Organization): Promise<void> {
    await this.prisma.run(async () => {
      const db = this.prisma.client;
      await db.organization.upsert({
        where: { id: org.id },
        create: { id: org.id, name: org.name },
        update: { name: org.name },
      });
      // The aggregate is authoritative: members absent from it are removed, the rest upserted.
      await db.membership.deleteMany({
        where: { workspaceId: org.id, userId: { notIn: org.memberships.map((m) => m.userId) } },
      });
      for (const m of org.memberships)
        await db.membership.upsert({
          where: { workspaceId_userId: { workspaceId: org.id, userId: m.userId } },
          create: { workspaceId: org.id, userId: m.userId, role: m.role, joinedAt: m.joinedAt },
          update: { role: m.role },
        });
    });
  }

  async findById(id: string): Promise<Organization | null> {
    const row = await this.prisma.client.organization.findUnique({ where: { id }, include: WITH_MEMBERS });
    return row ? toOrganization(row) : null;
  }

  async listForUser(userId: string): Promise<Organization[]> {
    const rows = await this.prisma.client.organization.findMany({
      where: { memberships: { some: { userId } } },
      include: WITH_MEMBERS,
      orderBy: { name: "asc" },
    });
    return rows.map(toOrganization);
  }
}

type SessionRow = {
  id: string;
  userId: string;
  workspaceId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};
const toSession = (s: SessionRow): Session => ({
  id: s.id,
  userId: s.userId,
  organizationId: s.workspaceId,
  tokenHash: s.tokenHash,
  createdAt: s.createdAt,
  expiresAt: s.expiresAt,
  revokedAt: s.revokedAt,
});

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: NewSession): Promise<Session> {
    return toSession(
      await this.prisma.client.session.create({
        data: {
          userId: input.userId,
          workspaceId: input.organizationId,
          tokenHash: input.tokenHash,
          createdAt: input.createdAt,
          expiresAt: input.expiresAt,
        },
      }),
    );
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await this.prisma.client.session.findUnique({ where: { tokenHash } });
    return row ? toSession(row) : null;
  }

  async save(session: Session): Promise<void> {
    // Only revocation changes after creation.
    await this.prisma.client.session.update({
      where: { id: session.id },
      data: { revokedAt: session.revokedAt },
    });
  }
}
