import { Module } from "@nestjs/common";
import { CategoriesController } from "./categories.controller";
import { LanguageService } from "./language.service";
import { InformationController } from "./information.controller";
import { ShippingController } from "./shipping.controller";
import { ProductsController } from "./products.controller";
import { StoreController } from "./store.controller";

@Module({
  controllers: [ProductsController, CategoriesController, StoreController, InformationController, ShippingController],
  providers: [LanguageService],
  exports: [LanguageService],
})
export class CatalogModule {}
