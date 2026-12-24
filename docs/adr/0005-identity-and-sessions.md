# ADR-0005: Identity, sessions and password hashing

Status: accepted (2026-12-04)

## Context

ADR-0004 left a known gap: no identity context, so production denies everyone and development trusts `x-dev-*` headers. Nexus needs real sign-in that yields the `Principal` (`userId`, `workspaceId`, `roles`) every use case already consumes.

## Decision

- **Server-side sessions with an httpOnly cookie.** Sign-in creates a `Session` row and sets `nexus_session` (`HttpOnly; Secure; SameSite=Lax; Path=/`). The browser never holds a readable credential; sign-out and compromise response are a row update (`revoked_at`), which a stateless JWT cannot do without a denylist. One Postgres lookup per request is acceptable at this scale. No third-party identity provider: it would add a vendor and a tenant-mapping problem before any customer needs SSO. A provider can later sit behind the same `SignIn` port.
- **Opaque random token, stored hashed.** 32 bytes from the CSPRNG (`base64url`). Only `sha256(token)` is persisted and looked up, so a database leak does not yield usable sessions. A fast hash is correct because the input has 256 bits of entropy (unlike a password). Sessions have an absolute expiry (default 7 days) and a `revoked_at`.
- **Password hashing: `node:crypto` scrypt**, no dependency (AGENTS.md section 7: prefer the platform). scrypt is memory-hard and standardised (RFC 7914); parameters (N=2^15, r=8, p=1, 16-byte random salt, 64-byte key) are encoded in the stored string (`scrypt$N$r$p$salt$hash`) so they can be raised later with rehash-on-login. Verification uses `timingSafeEqual`. Argon2id is marginally preferred by OWASP, but needs a native dependency; revisit if one lands on the platform.
- **Model.** `User` (global, unique normalized email), `Organization` (the identity face of a workspace; `organization.id = workspace.id`), `Membership` (user, organization, role: `owner` or one of the seven roles of ADR-0006), `Session` (user, organization, token hash, expiry, revocation). Invariants, pure in the domain: one membership per user per organization; at least one owner always. `owner` and `admin` both map to the `admin` role of `Principal`; `approver` and `viewer` map to themselves.
- **Tenant scope.** A session is bound to exactly one organization, so the principal's workspace comes from the session, never from the request. A member of tenant A presenting any tenant B identifier gets 404, as in ADR-0004.
- **Edge.** Wrong email or password are indistinguishable (`INVALID_CREDENTIALS`, 401), so accounts cannot be enumerated; an unknown email still pays one hash. Failed sign-ins are throttled: **5 failures per email per 15 minutes** (window counted from the first failure), then `429 RATE_LIMITED` with `retryAfterSeconds`, even for the right password; a success resets the count. The counter is in process memory (`InMemorySignInThrottle`): with N instances the effective limit is N x 5 and a restart clears it, so move it to a shared store before running more than one instance. An attacker can lock out a known email for 15 minutes; that is accepted over allowing unlimited guessing.
- **Principal resolution.** `PRINCIPAL_RESOLVER` is now provided by the identity module: session cookie first; outside production the `x-dev-*` headers remain a fallback so existing tests and local work keep running; production accepts sessions only. Membership is re-read on every request, so removing a member ends their access immediately. Typed errors: `INVALID_CREDENTIALS`, `SESSION_EXPIRED`, `UNAUTHENTICATED` (401), `RATE_LIMITED` (429), mapped once in `ErrorFilter`.
- **Not built yet:** registration/onboarding over HTTP (`RegisterOrganizationUseCase` creates a tenant with its founding owner in one transaction; today only the `db:seed` command and tests call it), password reset, CSRF token, session listing/"sign out everywhere".

## Consequences

- Cookie auth means state-changing routes need CSRF care: `SameSite=Lax` plus JSON-only bodies for now; add an explicit token before any cross-site embedding. The web app therefore reaches the API on its own origin (`/api/*`, a Next.js rewrite to `API_URL`); the API sends no CORS headers.
- Sessions are in Postgres, so horizontal scale needs nothing extra; if lookup load grows, cache by token hash with a short TTL.
- The `x-dev-*` resolver stays for tests/development until the session resolver replaces it in the sign-in issue.
