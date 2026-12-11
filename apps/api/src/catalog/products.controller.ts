import { Controller, Get, Param, Query } from "@nestjs/common";
import type { ProductSort } from "@yiti/shared";
import { productSortSchema } from "@yiti/shared";
import { apiError } from "../common/errors";
import { bool, num, str } from "../common/query";
import {
  getProduct,
  getProductReviews,
  listProducts,
  listProductsByIds,
  listRelatedProducts,
} from "../queries/products";
import { LanguageService } from "./language.service";

const SORTS = new Set(productSortSchema.options);

function sort(value: unknown): ProductSort | undefined {
  const candidate = str(value);
  return candidate && SORTS.has(candidate as ProductSort) ? (candidate as ProductSort) : undefined;
}

@Controller("products")
export class ProductsController {
  constructor(private readonly language: LanguageService) {}

  @Get()
  async list(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listProducts({
      languageId: resolved.id,
      page: num(query.page),
      perPage: num(query.perPage),
      categoryId: num(query.categoryId),
      manufacturerId: num(query.manufacturerId),
      search: str(query.search) ?? str(query.term),
      minPrice: num(query.minPrice),
      maxPrice: num(query.maxPrice),
      inStock: bool(query.inStock),
      sort: sort(query.sort),
    });
  }

  /** Declared before ":id" so the literal path is not read as a product id. */
  @Get("batch")
  async batch(@Query() query: Record<string, string>) {
    const ids = (str(query.ids) ?? "")
      .split(",")
      .map((value) => num(value.trim()))
      .filter((value): value is number => value !== undefined);

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listProductsByIds(ids, { languageId: resolved.id });
  }

  @Get(":id")
  async detail(@Param("id") id: string, @Query() query: Record<string, string>) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const product = await getProduct(productId, { languageId: resolved.id });
    if (!product) throw apiError(404, "not_found", "المنتج مش موجود.");
    return product;
  }

  @Get(":id/related")
  async related(@Param("id") id: string, @Query() query: Record<string, string>) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listRelatedProducts(productId, {
      languageId: resolved.id,
      limit: num(query.limit),
    });
  }

  @Get(":id/reviews")
  async reviews(@Param("id") id: string, @Query() query: Record<string, string>) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");
    return getProductReviews(productId, { page: num(query.page), perPage: num(query.perPage) });
  }
}
