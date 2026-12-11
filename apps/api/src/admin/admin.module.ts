import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { ProductImagesController } from "./product-images.controller";
import { CategoriesController } from "./categories.controller";

@Module({
  imports: [CatalogModule],
  controllers: [AdminController, ProductImagesController, CategoriesController],
  providers: [AdminService],
})
export class AdminModule {}
