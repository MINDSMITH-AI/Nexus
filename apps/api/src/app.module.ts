import { Module } from "@nestjs/common";
import { PlatformModule } from "./contexts/platform/platform.module.js";

@Module({ imports: [PlatformModule] })
export class AppModule {}
