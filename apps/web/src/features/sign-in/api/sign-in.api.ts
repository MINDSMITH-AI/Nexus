import { CurrentPrincipal, type SignInRequest } from "@nexus/contracts";
import { postJson } from "@/shared/lib/http";

export const signIn = (body: SignInRequest) => postJson("/v1/auth/sign-in", body, CurrentPrincipal);
