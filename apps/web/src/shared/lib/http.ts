import { ApiError } from "@nexus/contracts";
import type { z } from "zod";

// Same origin: next.config.ts proxies /api to the API, so the SameSite=Lax session cookie stays first-party (ADR-0005).
const BASE = "/api";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

/** The only place the web app calls fetch. Every response is parsed against its contract. */
async function request<S extends z.ZodType>(path: string, schema: S, init: RequestInit): Promise<z.infer<S>> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { credentials: "include", ...init });
  } catch {
    throw new ApiRequestError("Can't reach the API.", 0, "UNREACHABLE");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = ApiError.safeParse(body);
    throw new ApiRequestError(
      err.success ? err.data.error.message : `Request failed (HTTP ${res.status}).`,
      res.status,
      err.success ? err.data.error.code : "HTTP",
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new ApiRequestError(
      "The API sent a response Nexus doesn't understand.",
      res.status,
      "BAD_RESPONSE",
    );
  return parsed.data;
}

export const getJson = <S extends z.ZodType>(path: string, schema: S, signal?: AbortSignal) =>
  request(path, schema, signal ? { signal } : {});

const send =
  (method: "POST" | "PUT") =>
  <S extends z.ZodType>(path: string, body: unknown, schema: S) =>
    request(
      path,
      schema,
      // `body` undefined sends no body at all (Fastify rejects an empty JSON body).
      body === undefined
        ? { method }
        : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    );

export const postJson = send("POST");
export const putJson = send("PUT");
