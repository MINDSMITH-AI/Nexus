import { AsyncLocalStorage } from "node:async_hooks";
import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import type { TransactionRunner } from "../../application/transaction-runner.js";
import { PrismaClient, type Prisma } from "./generated/client.js";

export const DATABASE_URL = Symbol("DATABASE_URL");

type Client = PrismaClient | Prisma.TransactionClient;

/**
 * The one place that owns the database connection. Inside `run`, `client` is the transaction's client, so every
 * repository called from the use case commits or rolls back together.
 */
@Injectable()
export class PrismaService implements TransactionRunner, OnModuleDestroy {
  private readonly root: PrismaClient;
  private readonly scope = new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(@Inject(DATABASE_URL) url: string) {
    this.root = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }

  get client(): Client {
    return this.scope.getStore() ?? this.root;
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.scope.getStore()) return work(); // already inside a transaction: join it
    return this.root.$transaction((tx) => this.scope.run(tx, work), { timeout: 15_000 });
  }

  async onModuleDestroy(): Promise<void> {
    await this.root.$disconnect();
  }
}
