import { EmptyState } from "./empty-state";

/**
 * Shown when the store database is not reachable (for example on a fresh
 * checkout with no DATABASE_URL). No placeholder products are rendered: an
 * empty, honest state beats fake data.
 */
export function DataUnavailable({ section }: { section: string }) {
  return (
    <EmptyState
      title={`${section} غير متاح الآن`}
      description="قاعدة بيانات المتجر مش متصلة في البيئة الحالية. أول ما الربط يتم، القسم ده هيعرض البيانات الحقيقية من غير أي تغيير في الكود."
    />
  );
}
