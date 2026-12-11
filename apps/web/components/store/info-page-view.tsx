import type { InfoPage } from "@/content/pages";
import { Breadcrumbs } from "./breadcrumbs";

/**
 * A static information page. Same words as the old store, set in the new
 * typography; the body direction follows the captured text.
 */
export function InfoPageView({ page, children }: { page: InfoPage; children?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: "الرئيسية", href: "/" }, { label: page.title }]} />

      <article className="mt-6 max-w-3xl">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{page.title}</h1>
        <div
          dir={page.direction}
          className={`mt-6 space-y-4 text-sm leading-7 text-ink-soft ${page.direction === "ltr" ? "text-left" : ""}`}
        >
          {page.blocks.map((block, index) => {
            if (block.kind === "heading") {
              return block.level === 2 ? (
                <h2 key={index} className="pt-2 text-base font-semibold text-ink">
                  {block.text}
                </h2>
              ) : (
                <h3 key={index} className="pt-1 text-sm font-semibold text-ink">
                  {block.text}
                </h3>
              );
            }
            if (block.kind === "list") {
              return (
                <ul key={index} className="list-disc space-y-1.5 ps-5">
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>{item}</li>
                  ))}
                </ul>
              );
            }
            return <p key={index}>{block.text}</p>;
          })}
        </div>
        {children}
      </article>
    </div>
  );
}
