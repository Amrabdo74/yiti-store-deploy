import { Module } from "@nestjs/common";
import { VendorAuthService } from "./vendor-auth.service";
import { VendorController } from "./vendor.controller";

@Module({
  controllers: [VendorController],
  providers: [VendorAuthService],
})
export class VendorsModule {}
