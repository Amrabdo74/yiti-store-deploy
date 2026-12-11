import { Controller, Get, Query } from "@nestjs/common";
import { num, str } from "../common/query";
import { getFlatShippingQuote } from "../queries/settings";
import { LanguageService } from "./language.service";

@Controller("shipping")
export class ShippingController {
  constructor(private readonly language: LanguageService) {}

  @Get()
  async quote(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return getFlatShippingQuote(resolved.id);
  }
}
