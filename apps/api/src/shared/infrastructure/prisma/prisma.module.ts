import { Global, Module } from "@nestjs/common";
import { TRANSACTION_RUNNER } from "../../application/transaction-runner.js";
import { loadEnv } from "../../config/env.js";
import { DATABASE_URL, PrismaService } from "./prisma.service.js";

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_URL,
      useFactory: (): string => {
        const url = loadEnv().DATABASE_URL;
        if (!url) throw new Error("Invalid configuration: DATABASE_URL is required");
        return url;
      },
    },
    PrismaService,
    { provide: TRANSACTION_RUNNER, useExisting: PrismaService },
  ],
  exports: [PrismaService, TRANSACTION_RUNNER],
})
export class PrismaModule {}
