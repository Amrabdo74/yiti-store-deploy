import { Controller, Get } from "@nestjs/common";
import { apiError } from "../common/errors";
import { getDefaultLanguage, getLanguages } from "../queries/languages";
import { listManufacturers } from "../queries/manufacturers";

@Controller()
export class StoreController {
  @Get("languages")
  languages() {
    return getLanguages();
  }

  @Get("languages/default")
  async defaultLanguage() {
    const language = await getDefaultLanguage();
    if (!language) throw apiError(404, "no-language", "مفيش لغة مفعّلة في المتجر.");
    return language;
  }

  @Get("manufacturers")
  manufacturers() {
    return listManufacturers();
  }
}
