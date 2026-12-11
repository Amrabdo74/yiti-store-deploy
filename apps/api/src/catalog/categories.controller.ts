import { Controller, Get, Param, Query } from "@nestjs/common";
import { apiError } from "../common/errors";
import { num, str } from "../common/query";
import {
  categoryProductCounts,
  findCategoryIdsByNames,
  getCategory,
  getCategoryBreadcrumb,
  getCategoryChildren,
  getCategoryTree,
} from "../queries/categories";
import { LanguageService } from "./language.service";

@Controller("categories")
export class CategoriesController {
  constructor(private readonly language: LanguageService) {}

  @Get()
  async tree(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return getCategoryTree({ languageId: resolved.id });
  }

  /** Products per category, for the home page's tiles and rows. */
  @Get("counts")
  async counts() {
    return categoryProductCounts();
  }

  /** Declared before :id so "ids" is not read as a category id. */
  @Get("ids")
  async idsByName(@Query() query: Record<string, string>) {
    const names = (str(query.names) ?? "")
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name !== "");
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const found = await findCategoryIdsByNames(names, { languageId: resolved.id });
    return { ids: Object.fromEntries(found) };
  }

  @Get(":id")
  async detail(@Param("id") id: string, @Query() query: Record<string, string>) {
    const categoryId = num(id);
    if (categoryId === undefined) throw apiError(404, "not_found", "القسم مش موجود.");

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const category = await getCategory(categoryId, { languageId: resolved.id });
    if (!category) throw apiError(404, "not_found", "القسم مش موجود.");
    return category;
  }

  @Get(":id/breadcrumb")
  async breadcrumb(@Param("id") id: string, @Query() query: Record<string, string>) {
    const categoryId = num(id);
    if (categoryId === undefined) throw apiError(404, "not_found", "القسم مش موجود.");
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return getCategoryBreadcrumb(categoryId, { languageId: resolved.id });
  }

  @Get(":id/children")
  async children(@Param("id") id: string, @Query() query: Record<string, string>) {
    const categoryId = num(id);
    if (categoryId === undefined) throw apiError(404, "not_found", "القسم مش موجود.");
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return getCategoryChildren(categoryId, { languageId: resolved.id });
  }
}
