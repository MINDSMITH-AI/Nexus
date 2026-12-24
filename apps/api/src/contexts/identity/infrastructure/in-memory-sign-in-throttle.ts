import { Injectable } from "@nestjs/common";
import { rateLimited } from "../../../shared/domain/errors.js";
import type { SignInThrottle } from "../application/ports.js";

export const MAX_FAILED_SIGN_INS = 5;
export const FAILED_SIGN_IN_WINDOW_MS = 15 * 60_000;
const MAX_TRACKED_KEYS = 10_000;

/**
 * At most 5 failed sign-ins per email per 15-minute window (counted from the first failure); further attempts get
 * 429 with the seconds left, even with the right password. A success resets the count.
 * shortcut: state is per process, so N instances allow N x 5 attempts and a restart clears it; move to a shared
 * store (Postgres or Redis) when the API runs on more than one instance.
 * Known trade-off: an attacker can lock a victim's email out for 15 minutes; accepted over allowing guessing.
 */
@Injectable()
export class InMemorySignInThrottle implements SignInThrottle {
  private readonly failures = new Map<string, { count: number; since: number }>();

  assertAllowed(key: string, now: Date): void {
    const entry = this.failures.get(key);
    if (!entry) return;
    const remaining = entry.since + FAILED_SIGN_IN_WINDOW_MS - now.getTime();
    if (remaining <= 0) {
      this.failures.delete(key);
      return;
    }
    if (entry.count >= MAX_FAILED_SIGN_INS)
      throw rateLimited("Too many failed sign-in attempts, try again later", Math.ceil(remaining / 1000));
  }

  recordFailure(key: string, now: Date): void {
    const t = now.getTime();
    const entry = this.failures.get(key);
    if (entry && t < entry.since + FAILED_SIGN_IN_WINDOW_MS) entry.count += 1;
    else this.failures.set(key, { count: 1, since: t });
    if (this.failures.size > MAX_TRACKED_KEYS) this.prune(t); // bound memory against made-up emails
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  private prune(t: number): void {
    for (const [key, e] of this.failures)
      if (t >= e.since + FAILED_SIGN_IN_WINDOW_MS) this.failures.delete(key);
  }
}
