/**
 * A block of schema.org data for search engines.
 *
 * The JSON is built on the server from the same rows the page shows, so what a
 * crawler reads is what a visitor sees. `<` is escaped so a product name can
 * never close the script tag.
 */
export function StructuredData({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
