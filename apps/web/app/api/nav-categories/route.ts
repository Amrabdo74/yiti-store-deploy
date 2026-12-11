import { NextResponse } from "next/server";
import { getDefaultLanguage } from "@/lib/api/languages";
import { getTopLevelCategories } from "@/lib/api/categories";
import { logFailure } from "@/lib/log";

/**
 * The category list for the mobile drawer.
 *
 * Read on demand from the page's own API rather than at build time, so the
 * drawer always shows the live catalogue and the header stays static.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const language = await getDefaultLanguage();
    if (!language) return NextResponse.json({ categories: [] });

    const categories = await getTopLevelCategories(language.id);
    return NextResponse.json({
      categories: categories.map((category) => ({ id: category.id, name: category.name })),
    });
  } catch (error) {
    logFailure("nav:categories", error);
    return NextResponse.json({ categories: [] }, { status: 200 });
  }
}
