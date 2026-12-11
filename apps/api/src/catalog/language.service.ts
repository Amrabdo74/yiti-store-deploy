import { Injectable } from "@nestjs/common";
import type { Language } from "@yiti/shared";
import { apiError } from "../common/errors";
import { getDefaultLanguage, getLanguages } from "../queries/languages";

/**
 * Resolves which store language a request reads in.
 *
 * The storefront has one language today, so callers may leave it out: the
 * default language is used. An explicit id is honoured only when it exists.
 */
@Injectable()
export class LanguageService {
  async resolve(languageId?: number): Promise<Language> {
    if (languageId !== undefined) {
      const languages = await getLanguages();
      const match = languages.find((language) => language.id === languageId);
      if (match) return match;
    }

    const fallback = await getDefaultLanguage();
    if (!fallback) {
      throw apiError(409, "no-language", "مفيش لغة مفعّلة في المتجر.");
    }
    return fallback;
  }
}
