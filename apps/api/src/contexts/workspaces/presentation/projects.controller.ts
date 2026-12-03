import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  UseGuards,
  HttpCode,
} from "@nestjs/common";
import { CreateProjectRequest, type Project as ProjectDto, type ProjectList } from "@nexus/contracts";
import { CurrentCall } from "../../../shared/http/current-call.decorator.js";
import { PrincipalGuard } from "../../../shared/http/principal.guard.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import type { CallContext } from "../../../shared/domain/principal.js";
import {
  ArchiveProjectUseCase,
  CreateProjectUseCase,
  ListProjectsUseCase,
} from "../application/projects.use-cases.js";
import type { Project } from "../domain/project.js";

const toDto = (p: Project): ProjectDto => ({
  id: p.id,
  workspaceId: p.workspaceId,
  slug: p.slug,
  name: p.name,
  archivedAt: p.archivedAt?.toISOString() ?? null,
  createdAt: p.createdAt.toISOString(),
});

@Controller("v1/projects")
@UseGuards(PrincipalGuard)
export class ProjectsController {
  constructor(
    @Inject(CreateProjectUseCase) private readonly create: CreateProjectUseCase,
    @Inject(ListProjectsUseCase) private readonly list: ListProjectsUseCase,
    @Inject(ArchiveProjectUseCase) private readonly archive: ArchiveProjectUseCase,
  ) {}

  @Get()
  async get(@CurrentCall() ctx: CallContext): Promise<ProjectList> {
    return { items: (await this.list.execute(ctx)).map(toDto) };
  }

  @Post()
  async post(
    @CurrentCall() ctx: CallContext,
    @Body(new ZodValidationPipe(CreateProjectRequest)) body: CreateProjectRequest,
  ): Promise<ProjectDto> {
    return toDto(await this.create.execute(ctx, body));
  }

  @Post(":id/archive")
  @HttpCode(200)
  async archiveProject(
    @CurrentCall() ctx: CallContext,
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<ProjectDto> {
    return toDto(await this.archive.execute(ctx, id));
  }
}
