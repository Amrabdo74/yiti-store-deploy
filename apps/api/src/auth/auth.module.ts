import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { OptionalSessionGuard, SessionGuard } from "./session.guard";

@Module({
  imports: [CatalogModule],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, OptionalSessionGuard],
  exports: [SessionGuard, OptionalSessionGuard],
})
export class AuthModule {}
