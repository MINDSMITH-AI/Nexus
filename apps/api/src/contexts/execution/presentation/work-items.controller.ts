import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards } from "@nestjs/common";
import {
  CreateWorkItemRequest,
  ListWorkItemsQuery,
  type WorkItem as WorkItemDto,
  type WorkItemList,
} from "@nexus/contracts";
import type { CallContext } from "../../../shared/domain/principal.js";
import { CurrentCall } from "../../../shared/http/current-call.decorator.js";
import { PrincipalGuard } from "../../../shared/http/principal.guard.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import {
  CreateWorkItemUseCase,
  GetWorkItemUseCase,
  ListWorkItemsUseCase,
} from "../application/work-items.use-cases.js";
import type { WorkItem } from "../domain/work-item.js";

const toDto = (w: WorkItem): WorkItemDto => ({
  id: w.id,
  workspaceId: w.workspaceId,
  projectId: w.projectId,
  title: w.title,
  riskTier: w.riskTier,
  stage: w.stage,
  createdAt: w.createdAt.toISOString(),
});

@Controller("v1/work-items")
@UseGuards(PrincipalGuard)
export class WorkItemsController {
  constructor(
    @Inject(CreateWorkItemUseCase) private readonly create: CreateWorkItemUseCase,
    @Inject(ListWorkItemsUseCase) private readonly list: ListWorkItemsUseCase,
    @Inject(GetWorkItemUseCase) private readonly getOne: GetWorkItemUseCase,
  ) {}

  @Get()
  async get(
    @CurrentCall() ctx: CallContext,
    @Query(new ZodValidationPipe(ListWorkItemsQuery)) query: ListWorkItemsQuery,
  ): Promise<WorkItemList> {
    return { items: (await this.list.execute(ctx, query.projectId)).map(toDto) };
  }

  @Post()
  async post(
    @CurrentCall() ctx: CallContext,
    @Body(new ZodValidationPipe(CreateWorkItemRequest)) body: CreateWorkItemRequest,
  ): Promise<WorkItemDto> {
    return toDto(await this.create.execute(ctx, body));
  }

  @Get(":id")
  async byId(
    @CurrentCall() ctx: CallContext,
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<WorkItemDto> {
    return toDto(await this.getOne.execute(ctx, id));
  }
}
