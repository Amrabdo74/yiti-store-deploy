import { Injectable } from "@nestjs/common";
import type { Language } from "@yiti/shared";
import { apiError } from "../common/errors";
import { getDefaultLanguage, getLanguages } from "../queries/languages";

/**
 * Resolves which store language a request reads in.
 *
 * `?lang=` carries a code ("ar", "en") and wins over an explicit id only when
 * it names a configured language; "en" matches the stored "en-gb" by its base
 * code, so the storefront never has to know how the store was installed.
 * Anything unknown falls back to the default language.
 */
@Injectable()
export class LanguageService {
  async resolve(languageId?: number, langCode?: string): Promise<Language> {
    const code = langCode?.trim().toLowerCase();
    if (code) {
      const languages = await getLanguages();
      const exact = languages.find((language) => language.code.toLowerCase() === code);
      if (exact) return exact;
      const byBase = languages.find(
        (language) => language.code.toLowerCase().split("-")[0] === code,
      );
      if (byBase) return byBase;
    }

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
