import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { AccountController } from "./account.controller";
import { ReturnsController } from "./returns.controller";
import { ReturnsService } from "./returns.service";
import { AccountService } from "./account.service";

@Module({
  imports: [CatalogModule],
  controllers: [AccountController, ReturnsController],
  providers: [AccountService, ReturnsService],
})
export class AccountModule {}
