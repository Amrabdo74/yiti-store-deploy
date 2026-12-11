import type { CategoryDetail, CategoryNode, CategorySummary } from "@yiti/shared";
import { ApiError, apiFetch } from "./client";

export async function getCategoryTree(params: { languageId: number }): Promise<CategoryNode[]> {
  return apiFetch<CategoryNode[]>("/api/categories", { query: { languageId: params.languageId } });
}

export async function getCategoryChildren(
  parentId: number,
  params: { languageId: number },
): Promise<CategorySummary[]> {
  return apiFetch<CategorySummary[]>(`/api/categories/${parentId}/children`, {
    query: { languageId: params.languageId },
  });
}

export async function getCategory(
  id: number,
  params: { languageId: number },
): Promise<CategoryDetail | null> {
  try {
    return await apiFetch<CategoryDetail>(`/api/categories/${id}`, {
      query: { languageId: params.languageId },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getCategoryBreadcrumb(
  id: number,
  params: { languageId: number },
): Promise<CategorySummary[]> {
  return apiFetch<CategorySummary[]>(`/api/categories/${id}/breadcrumb`, {
    query: { languageId: params.languageId },
  });
}

export async function findCategoryIdsByNames(
  names: string[],
  params: { languageId: number },
): Promise<Map<string, number>> {
  if (names.length === 0) return new Map();
  const result = await apiFetch<{ ids: Record<string, number> }>("/api/categories/ids", {
    query: { names: names.join(","), languageId: params.languageId },
  });
  return new Map(Object.entries(result.ids));
}
