import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">{siteConfig.name}</p>
          <p className="max-w-sm text-xs leading-6 text-muted">{siteConfig.description}</p>
        </div>
        <div className="space-y-1 text-xs text-muted">
          <p>العملة: {siteConfig.currency}</p>
          <p>الأسعار معروضة بالريال العماني بثلاث خانات عشرية.</p>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto w-full max-w-6xl px-4 py-4 text-[11px] text-muted">
          © {siteConfig.name}. جميع الحقوق محفوظة.
        </p>
      </div>
    </footer>
  );
}
