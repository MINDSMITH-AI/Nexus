import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import pg from "pg";

let container: StartedPostgreSqlContainer | undefined;

/** One real PostgreSQL 18 for the whole run, with every migration applied in order. Never a mocked database. */
export async function setup(): Promise<void> {
  container = await new PostgreSqlContainer("postgres:18").start();
  const url = container.getConnectionUri();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const root = join(import.meta.dirname, "../prisma/migrations");
  for (const dir of readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort())
    await client.query(readFileSync(join(root, dir, "migration.sql"), "utf8"));
  await client.end();
  process.env["DATABASE_URL"] = url;
  process.env["NODE_ENV"] = "test";
}

export async function teardown(): Promise<void> {
  await container?.stop();
}
