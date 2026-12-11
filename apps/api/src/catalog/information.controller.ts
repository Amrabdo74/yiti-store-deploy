import { Controller, Get, Param, Query } from "@nestjs/common";
import { apiError } from "../common/errors";
import { num, str } from "../common/query";
import { getInformationPage } from "../queries/information";
import { LanguageService } from "./language.service";

@Controller("information")
export class InformationController {
  constructor(private readonly language: LanguageService) {}

  @Get(":id")
  async detail(@Param("id") id: string, @Query() query: Record<string, string>) {
    const informationId = num(id);
    if (informationId === undefined) throw apiError(404, "not_found", "الصفحة مش موجودة.");

    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const page = await getInformationPage(informationId, { languageId: resolved.id });
    if (!page) throw apiError(404, "not_found", "الصفحة مش موجودة.");
    return page;
  }
}
