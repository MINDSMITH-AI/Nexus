export type Repository = {
  readonly id: number;
  readonly fullName: string;
  readonly private: boolean;
  readonly defaultBranch: string;
};

/** Reads from GitHub as the App. No GitHub types cross this port. */
export interface GitHubClient {
  /** The account an installation belongs to; fails when the App has no such installation. */
  accountOf(installationId: number): Promise<string>;
  listRepositories(installationId: number): Promise<Repository[]>;
}

export type Installation = {
  readonly workspaceId: string;
  readonly installationId: number;
  readonly accountLogin: string;
};

export type Binding = {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly repositoryId: number;
  readonly fullName: string;
};

export type Delivery = {
  readonly deliveryId: string;
  readonly event: string;
  readonly installationId: number | null;
};

export interface IntegrationRepository {
  findInstallation(workspaceId: string): Promise<Installation | null>;
  /** False when the installation, or this workspace, is already linked. */
  insertInstallation(installation: Installation): Promise<boolean>;
  listBindings(workspaceId: string): Promise<Binding[]>;
  saveBinding(binding: Binding): Promise<void>;
  /** The workspace an installation is linked to: how an unauthenticated webhook finds its tenant. */
  workspaceOfInstallation(installationId: number): Promise<string | null>;
  /** False when this delivery was already recorded. */
  insertDelivery(delivery: Delivery): Promise<boolean>;
}

/** The webhook secret, or `null` when webhooks are not configured. */
export const WEBHOOK_SECRET = Symbol("WEBHOOK_SECRET");
/** `null` when no GitHub App is configured. */
export const GITHUB_CLIENT = Symbol("GITHUB_CLIENT");
export const INTEGRATION_REPOSITORY = Symbol("INTEGRATION_REPOSITORY");
