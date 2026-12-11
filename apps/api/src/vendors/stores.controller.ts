import { Controller, Get, Param, Query } from "@nestjs/common";
import type { ProductSort } from "@yiti/shared";
import { productSortSchema } from "@yiti/shared";
import { apiError } from "../common/errors";
import { bool, num, str } from "../common/query";
import { LanguageService } from "../catalog/language.service";
import { listProducts } from "../queries/products";
import { getPublicStore, getStoreSellerId, listPublicStores } from "../queries/vendors";

const SORTS = new Set(productSortSchema.options);

function sort(value: unknown): ProductSort | undefined {
  const candidate = str(value);
  return candidate && SORTS.has(candidate as ProductSort) ? (candidate as ProductSort) : undefined;
}

/**
 * The public side of the sellers: the shops list and one shop's page.
 *
 * Only published shops are readable here, and only their approved products, so
 * a seller who is still waiting for approval never appears in the storefront.
 */
@Controller("stores")
export class StoresController {
  constructor(private readonly language: LanguageService) {}

  @Get()
  list(@Query() query: Record<string, string>) {
    return listPublicStores({ q: str(query.q), page: num(query.page), perPage: num(query.perPage) });
  }

  @Get(":id")
  async detail(@Param("id") id: string) {
    const storeId = num(id);
    if (storeId === undefined) throw apiError(404, "not_found", "المتجر مش موجود.");
    const store = await getPublicStore(storeId);
    if (!store) throw apiError(404, "not_found", "المتجر مش موجود.");
    return store;
  }

  @Get(":id/products")
  async products(@Param("id") id: string, @Query() query: Record<string, string>) {
    const storeId = num(id);
    if (storeId === undefined) throw apiError(404, "not_found", "المتجر مش موجود.");
    const sellerId = await getStoreSellerId(storeId);
    if (sellerId === null) throw apiError(404, "not_found", "المتجر مش موجود.");

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listProducts({
      languageId: resolved.id,
      sellerId,
      page: num(query.page),
      perPage: num(query.perPage),
      minPrice: num(query.minPrice),
      maxPrice: num(query.maxPrice),
      inStock: bool(query.inStock),
      sort: sort(query.sort),
    });
  }
}
