import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { StartRunRequest, type Run, type RunList } from "@nexus/contracts";
import type { CallContext } from "../../../shared/domain/principal.js";
import { CurrentCall } from "../../../shared/http/current-call.decorator.js";
import { PrincipalGuard } from "../../../shared/http/principal.guard.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { CancelRunUseCase, ListRunsUseCase, StartRunUseCase } from "../application/runs.use-cases.js";
import type { Job } from "../domain/job.js";

const toDto = (j: Job): Run => ({
  id: j.id,
  projectId: j.projectId,
  workItemId: j.workItemId,
  kind: j.kind,
  argv: [...j.argv],
  state: j.state,
  error: j.error,
  createdAt: j.createdAt.toISOString(),
  finishedAt: j.finishedAt?.toISOString() ?? null,
});

@Controller("v1")
@UseGuards(PrincipalGuard)
export class RunsController {
  constructor(
    @Inject(StartRunUseCase) private readonly start: StartRunUseCase,
    @Inject(CancelRunUseCase) private readonly cancel: CancelRunUseCase,
    @Inject(ListRunsUseCase) private readonly list: ListRunsUseCase,
  ) {}

  @Get("runs")
  async get(@CurrentCall() ctx: CallContext): Promise<RunList> {
    return { items: (await this.list.execute(ctx)).map(toDto) };
  }

  @Post("work-items/:id/runs")
  async post(
    @CurrentCall() ctx: CallContext,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(StartRunRequest)) body: StartRunRequest,
  ): Promise<Run> {
    return toDto(await this.start.execute(ctx, { workItemId: id, ...body }));
  }

  @Post("runs/:id/cancel")
  @HttpCode(200)
  async stop(@CurrentCall() ctx: CallContext, @Param("id", new ParseUUIDPipe()) id: string): Promise<Run> {
    return toDto(await this.cancel.execute(ctx, id));
  }
}
