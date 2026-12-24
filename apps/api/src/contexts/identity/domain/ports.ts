import type { NewUser, User } from "./user.js";
import type { Organization } from "./organization.js";
import type { NewSession, Session } from "./session.js";

export interface UserRepository {
  /** Throws a conflict when the email is taken. */
  create(input: NewUser): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
}

export interface OrganizationRepository {
  /** Inserts or replaces the whole aggregate (members included); throws a conflict on a duplicate member. */
  save(org: Organization): Promise<void>;
  findById(id: string): Promise<Organization | null>;
  /** The organizations a user belongs to, for choosing where to sign in. */
  listForUser(userId: string): Promise<Organization[]>;
}

export interface SessionRepository {
  create(input: NewSession): Promise<Session>;
  /** Looks up by the hash of the presented token, never by the token. */
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  save(session: Session): Promise<void>;
}

export const USER_REPOSITORY = Symbol("USER_REPOSITORY");
export const ORGANIZATION_REPOSITORY = Symbol("ORGANIZATION_REPOSITORY");
export const SESSION_REPOSITORY = Symbol("SESSION_REPOSITORY");
