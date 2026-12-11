import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { ProductImagesController } from "./product-images.controller";

@Module({
  imports: [CatalogModule],
  controllers: [AdminController, ProductImagesController],
  providers: [AdminService],
})
export class AdminModule {}
