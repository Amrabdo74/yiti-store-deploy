import { Controller, Get } from "@nestjs/common";
import { apiError } from "../common/errors";
import { getDefaultLanguage, getLanguages, languageCoverage } from "../queries/languages";
import { listManufacturers } from "../queries/manufacturers";
import { listStoreCurrencies } from "../queries/currencies";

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

  /** How much of the catalogue each language actually carries. */
  @Get("languages/coverage")
  coverage() {
    return languageCoverage();
  }

  /** The three currencies the old header offers, with the old store's own rates. */
  @Get("currencies")
  currencies() {
    return listStoreCurrencies();
  }

  @Get("manufacturers")
  manufacturers() {
    return listManufacturers();
  }
}
