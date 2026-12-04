export interface PasswordHasher {
  /** Returns a self-describing encoded hash (algorithm, parameters, salt, digest). */
  hash(password: string): Promise<string>;
  /** Constant-time comparison; false for a malformed encoded hash. */
  verify(password: string, encoded: string): Promise<boolean>;
}

/** Limits repeated failed sign-ins per key (the normalized email). */
export interface SignInThrottle {
  /** Throws a rate-limited error while the key is locked. */
  assertAllowed(key: string, now: Date): void;
  recordFailure(key: string, now: Date): void;
  reset(key: string): void;
}

export const PASSWORD_HASHER = Symbol("PASSWORD_HASHER");
export const SIGN_IN_THROTTLE = Symbol("SIGN_IN_THROTTLE");
