import { Module } from "@nestjs/common";
import { AccountController } from "./account.controller";
import { ReturnsController } from "./returns.controller";
import { ReturnsService } from "./returns.service";
import { AccountService } from "./account.service";

@Module({
  controllers: [AccountController, ReturnsController],
  providers: [AccountService, ReturnsService],
})
export class AccountModule {}
