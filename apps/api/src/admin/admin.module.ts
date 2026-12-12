import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { ProductImagesController } from "./product-images.controller";
import { CategoriesController } from "./categories.controller";
import { CouponsController } from "./coupons.controller";
import { InformationController } from "./information.controller";
import { DownloadsController } from "./downloads.controller";

@Module({
  imports: [CatalogModule],
  controllers: [
    AdminController,
    ProductImagesController,
    CategoriesController,
    CouponsController,
    InformationController,
    DownloadsController,
  ],
  providers: [AdminService],
})
export class AdminModule {}
