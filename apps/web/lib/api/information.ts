import { ApiError, apiFetch } from "./client";

export type InformationPage = {
  id: number;
  title: string;
  description: string;
  metaTitle: string | null;
  metaDescription: string | null;
};

/** One of the store's information pages, in the language being browsed. */
export async function getInformationPage(
  id: number,
  params: { languageId?: number; lang?: string },
): Promise<InformationPage | null> {
  try {
    return await apiFetch<InformationPage>(`/api/information/${id}`, {
      query: { languageId: params.languageId, lang: params.lang },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
