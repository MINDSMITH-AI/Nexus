import { describe, expect, it } from "vitest";
import type { DomainError } from "../../../shared/domain/errors.js";
import {
  FAILED_SIGN_IN_WINDOW_MS,
  InMemorySignInThrottle,
  MAX_FAILED_SIGN_INS,
} from "./in-memory-sign-in-throttle.js";

const t0 = new Date("2026-01-01T00:00:00Z");
const at = (ms: number) => new Date(t0.getTime() + ms);
const failN = (th: InMemorySignInThrottle, key: string, n: number) => {
  for (let i = 0; i < n; i++) th.recordFailure(key, t0);
};
const rejection = (f: () => void): DomainError | undefined => {
  try {
    f();
  } catch (e) {
    return e as DomainError;
  }
  return undefined;
};

describe("InMemorySignInThrottle", () => {
  it("allows up to the limit and then answers rate_limited with the seconds left", () => {
    const th = new InMemorySignInThrottle();
    failN(th, "a", MAX_FAILED_SIGN_INS - 1);
    expect(
      rejection(() => {
        th.assertAllowed("a", t0);
      }),
    ).toBeUndefined();
    th.recordFailure("a", t0);
    const err = rejection(() => {
      th.assertAllowed("a", at(60_000));
    });
    expect(err?.kind).toBe("rate_limited");
    expect(err?.details).toEqual({ retryAfterSeconds: (FAILED_SIGN_IN_WINDOW_MS - 60_000) / 1000 });
  });

  it("unlocks when the window ends, and starts a fresh count", () => {
    const th = new InMemorySignInThrottle();
    failN(th, "a", MAX_FAILED_SIGN_INS);
    expect(
      rejection(() => {
        th.assertAllowed("a", at(FAILED_SIGN_IN_WINDOW_MS - 1));
      }),
    ).toBeDefined();
    expect(
      rejection(() => {
        th.assertAllowed("a", at(FAILED_SIGN_IN_WINDOW_MS));
      }),
    ).toBeUndefined();
    th.recordFailure("a", at(FAILED_SIGN_IN_WINDOW_MS));
    expect(
      rejection(() => {
        th.assertAllowed("a", at(FAILED_SIGN_IN_WINDOW_MS));
      }),
    ).toBeUndefined();
  });

  it("a success resets, and keys are independent", () => {
    const th = new InMemorySignInThrottle();
    failN(th, "a", MAX_FAILED_SIGN_INS);
    expect(
      rejection(() => {
        th.assertAllowed("b", t0);
      }),
    ).toBeUndefined();
    th.reset("a");
    expect(
      rejection(() => {
        th.assertAllowed("a", t0);
      }),
    ).toBeUndefined();
  });
});
