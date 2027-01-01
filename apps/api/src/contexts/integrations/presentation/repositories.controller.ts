import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from "@nestjs/common";
import { BindRepositoryRequest, type RepositoryList } from "@nexus/contracts";
import type { CallContext } from "../../../shared/domain/principal.js";
import { CurrentCall } from "../../../shared/http/current-call.decorator.js";
import { PrincipalGuard } from "../../../shared/http/principal.guard.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { BindRepositoryUseCase, ListRepositoriesUseCase } from "../application/repositories.use-cases.js";

@Controller("v1")
@UseGuards(PrincipalGuard)
export class RepositoriesController {
  constructor(
    @Inject(ListRepositoriesUseCase) private readonly list: ListRepositoriesUseCase,
    @Inject(BindRepositoryUseCase) private readonly bind: BindRepositoryUseCase,
  ) {}

  @Get("repositories")
  get(@CurrentCall() ctx: CallContext): Promise<RepositoryList> {
    return this.list.execute(ctx);
  }

  @Put("projects/:id/repository")
  @HttpCode(200)
  async put(
    @CurrentCall() ctx: CallContext,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(BindRepositoryRequest)) body: BindRepositoryRequest,
  ): Promise<RepositoryList> {
    await this.bind.execute(ctx, { projectId: id, repositoryId: body.repositoryId });
    return this.list.execute(ctx);
  }
}
