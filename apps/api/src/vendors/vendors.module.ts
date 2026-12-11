import { Module } from "@nestjs/common";
import { VendorAuthService } from "./vendor-auth.service";
import { VendorController } from "./vendor.controller";
import { StoresController } from "./stores.controller";
import { CatalogModule } from "../catalog/catalog.module";

@Module({
  imports: [CatalogModule],
  controllers: [VendorController, StoresController],
  providers: [VendorAuthService],
})
export class VendorsModule {}
