import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";

/**
 * Placeholder home page. No real store pages yet — this only proves the
 * layout, RTL direction and Tailwind theme are wired up.
 */
export default function HomePage() {
  return (
    <section className="mx-auto max-w-xl space-y-6 text-center">
      <p className="text-sm font-medium text-brand-600">قيد الإنشاء</p>
      <h1 className="text-3xl font-semibold text-zinc-900">{siteConfig.name}</h1>
      <p className="text-sm leading-7 text-zinc-600">
        هذه نسخة جديدة من المتجر مبنية على Next.js. الصفحات والمنتجات هتتضاف
        تدريجيًا بعد تجهيز قاعدة البيانات.
      </p>
      <div className="flex justify-center gap-3">
        <Button>زر تجريبي</Button>
        <Button variant="outline">زر ثانوي</Button>
      </div>
    </section>
  );
}
