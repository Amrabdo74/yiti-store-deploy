import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import type { ProductSort } from "@yiti/shared";
import { productSortSchema } from "@yiti/shared";
import { z } from "zod";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { parseWith } from "../common/zod";
import { CurrentCustomer, OptionalSessionGuard } from "../auth/session.guard";
import { bool, num, str } from "../common/query";
import {
  getProduct,
  getProductReviews,
  listOffers,
  listProducts,
  listProductsByIds,
  listProductsWithFacets,
  listRelatedProducts,
  createReview,
  listBestsellers,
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

  /**
   * The listing, with the counts beside every filter.
   *
   * `brandIds`, `subcategoryId` and `attributeValues` narrow the same set the
   * grid shows, and `facets=0` skips the counts for callers that only want the
   * page (the home page rows, the seller panel).
   */
  @Get()
  async list(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const ids = (value: string | undefined) =>
      (value ?? "")
        .split(",")
        .map((part) => num(part.trim()))
        .filter((id): id is number => id !== undefined);

    const params = {
      languageId: resolved.id,
      page: num(query.page),
      perPage: num(query.perPage),
      categoryId: num(query.categoryId),
      subcategoryId: num(query.subcategoryId),
      manufacturerId: num(query.manufacturerId),
      brandIds: ids(str(query.brandIds)),
      attributeValues: (str(query.attributeValues) ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part !== ""),
      search: str(query.search) ?? str(query.term),
      searchInDescription: bool(query.desc) || bool(query.searchInDescription),
      minPrice: num(query.minPrice),
      maxPrice: num(query.maxPrice),
      inStock: bool(query.inStock),
      sort: sort(query.sort),
      // The list view shows a few lines of the description under the name.
      withExcerpt: query.view === "list",
    };

    if (query.facets === "0") return listProducts(params);
    return listProductsWithFacets(params);
  }

  /** The old store's SAVE 30% page: products with a discount running now. */
  @Get("offers")
  async offers(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listOffers({
      languageId: resolved.id,
      page: num(query.page),
      perPage: num(query.perPage),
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

  /**
   * The shop's bestsellers, which is what the old product page's «المنتجات الجانبية» block lists.
   * Declared before :id so «bestsellers» is not read as a product id.
   */
  @Get("bestsellers")
  async bestsellers(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listBestsellers({ languageId: resolved.id, limit: num(query.limit) });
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

  /**
   * A product review, the way the old store takes it: it is stored unapproved
   * and the shop decides, and a signed-out shopper may still write one because
   * the store allows guest reviews.
   */
  @Post(":id/reviews")
  @UseGuards(OptionalSessionGuard)
  async addReview(
    @Param("id") id: string,
    @Body() body: unknown,
    @CurrentCustomer() customerId: number | null,
  ) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "إرسال التقييمات متوقف في البيئة دي.");
    }

    const input = parseWith(
      z.object({
        author: z.string().trim().min(2).max(64),
        text: z.string().trim().min(5).max(3000),
        rating: z.number().int().min(1).max(5),
      }),
      body,
    );

    const product = await getProduct(productId, { languageId: (await this.language.resolve()).id });
    if (!product) throw apiError(404, "not_found", "المنتج مش موجود.");

    const reviewId = await createReview({
      productId,
      customerId: customerId ?? 0,
      author: input.author,
      text: input.text,
      rating: input.rating,
    });
    return { reviewId, approved: false };
  }

  @Get(":id/reviews")
  async reviews(@Param("id") id: string, @Query() query: Record<string, string>) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");
    return getProductReviews(productId, { page: num(query.page), perPage: num(query.perPage) });
  }
}
