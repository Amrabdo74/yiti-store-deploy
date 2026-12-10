import Link from "next/link";
import { siteConfig } from "@/lib/site";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-lg font-semibold text-brand-800">
            {siteConfig.name}
          </Link>
          <span className="text-xs text-zinc-500">{siteConfig.nameEn}</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12">{children}</main>

      <footer className="border-t border-zinc-200">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-zinc-500">
          {siteConfig.name} — {siteConfig.currency}
        </div>
      </footer>
    </div>
  );
}
