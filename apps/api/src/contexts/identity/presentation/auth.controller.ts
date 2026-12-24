import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import { SignInRequest, type CurrentPrincipal as CurrentPrincipalDto } from "@nexus/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";
import { loadEnv } from "../../../shared/config/env.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { SESSION_TTL_MS, SignInUseCase } from "../application/sign-in.use-case.js";
import {
  GetCurrentPrincipalUseCase,
  SignOutUseCase,
  type CurrentPrincipal,
} from "../application/session.use-cases.js";
import { clearedSessionCookie, readCookie, SESSION_COOKIE, sessionCookie } from "./session-cookie.js";

const toDto = (c: CurrentPrincipal): CurrentPrincipalDto => ({
  user: { id: c.user.id, email: c.user.email, displayName: c.user.displayName },
  workspaceId: c.principal.workspaceId,
  roles: [...c.principal.roles],
  sessionExpiresAt: c.expiresAt.toISOString(),
});

/** Domain errors (wrong password, expired session, throttled) are mapped once by the global ErrorFilter. */
@Controller("v1/auth")
export class AuthController {
  private readonly secure = loadEnv().NODE_ENV !== "development";

  constructor(
    @Inject(SignInUseCase) private readonly signIn: SignInUseCase,
    @Inject(SignOutUseCase) private readonly signOut: SignOutUseCase,
    @Inject(GetCurrentPrincipalUseCase) private readonly current: GetCurrentPrincipalUseCase,
  ) {}

  @Post("sign-in")
  @HttpCode(200)
  async signInRoute(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body(new ZodValidationPipe(SignInRequest)) body: SignInRequest,
  ): Promise<CurrentPrincipalDto> {
    const result = await this.signIn.execute({ ...body, correlationId: req.id });
    void reply.header("set-cookie", sessionCookie(result.token, SESSION_TTL_MS / 1000, this.secure));
    return toDto(result);
  }

  @Post("sign-out")
  @HttpCode(204)
  async signOutRoute(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.signOut.execute(readCookie(req.headers.cookie, SESSION_COOKIE), req.id);
    void reply.header("set-cookie", clearedSessionCookie(this.secure));
  }

  @Get("me")
  async me(@Req() req: FastifyRequest): Promise<CurrentPrincipalDto> {
    return toDto(await this.current.execute(readCookie(req.headers.cookie, SESSION_COOKIE)));
  }
}
