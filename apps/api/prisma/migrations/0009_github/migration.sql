-- GitHub App installation per workspace, and the repository bound to a project. No secrets are stored.
-- To undo: DROP TABLE "project_repositories", "github_installations";

CREATE TABLE "github_installations" (
    "workspace_id" UUID NOT NULL,
    "installation_id" BIGINT NOT NULL,
    "account_login" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "github_installations_pkey" PRIMARY KEY ("workspace_id")
);

-- One installation belongs to one workspace.
CREATE UNIQUE INDEX "github_installations_installation_id_key" ON "github_installations"("installation_id");

CREATE TABLE "project_repositories" (
    "project_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "repository_id" BIGINT NOT NULL,
    "full_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_repositories_pkey" PRIMARY KEY ("project_id")
);

CREATE INDEX "project_repositories_workspace_id_idx" ON "project_repositories"("workspace_id");

ALTER TABLE "project_repositories" ADD CONSTRAINT "project_repositories_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
