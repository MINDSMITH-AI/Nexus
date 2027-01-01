import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { Binding, Delivery, Installation, IntegrationRepository } from "../domain/ports.js";

@Injectable()
export class PrismaIntegrationRepository implements IntegrationRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findInstallation(workspaceId: string): Promise<Installation | null> {
    const row = await this.prisma.client.githubInstallation.findUnique({ where: { workspaceId } });
    return row
      ? { workspaceId, installationId: Number(row.installationId), accountLogin: row.accountLogin }
      : null;
  }

  async insertInstallation(i: Installation): Promise<boolean> {
    const { count } = await this.prisma.client.githubInstallation.createMany({
      data: [i],
      skipDuplicates: true,
    });
    return count === 1;
  }

  async listBindings(workspaceId: string): Promise<Binding[]> {
    const rows = await this.prisma.client.projectRepository.findMany({ where: { workspaceId } });
    return rows.map((r) => ({
      workspaceId,
      projectId: r.projectId,
      repositoryId: Number(r.repositoryId),
      fullName: r.fullName,
    }));
  }

  async saveBinding({ projectId, ...b }: Binding): Promise<void> {
    await this.prisma.client.projectRepository.upsert({
      where: { projectId, workspaceId: b.workspaceId },
      create: { projectId, ...b },
      update: { repositoryId: b.repositoryId, fullName: b.fullName },
    });
  }

  async workspaceOfInstallation(installationId: number): Promise<string | null> {
    const row = await this.prisma.client.githubInstallation.findUnique({ where: { installationId } });
    return row?.workspaceId ?? null;
  }

  async insertDelivery(delivery: Delivery): Promise<boolean> {
    const { count } = await this.prisma.client.githubDelivery.createMany({
      data: [delivery],
      skipDuplicates: true,
    });
    return count === 1;
  }
}
