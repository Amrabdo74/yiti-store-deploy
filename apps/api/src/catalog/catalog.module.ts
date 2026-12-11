import { Module } from "@nestjs/common";
import { CategoriesController } from "./categories.controller";
import { LanguageService } from "./language.service";
import { ProductsController } from "./products.controller";
import { StoreController } from "./store.controller";

@Module({
  controllers: [ProductsController, CategoriesController, StoreController],
  providers: [LanguageService],
  exports: [LanguageService],
})
export class CatalogModule {}
