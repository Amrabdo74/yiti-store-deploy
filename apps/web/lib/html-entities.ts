/**
 * Product rows from the old store sometimes hold their markup escaped
 * (`&lt;ul class=&quot;…`), the same way some information pages do. The old
 * admin shows the real tags in its description box, so the admin form decodes
 * the entities before filling the textarea: whoever edits sees the HTML they
 * are editing, not the escaping around it.
 *
 * `&amp;` is decoded last. Doing it first would turn `&amp;lt;` into a tag that
 * was only half escaped.
 */
export function decodeEntities(value: string): string {
  if (!value.includes("&")) return value;
  return value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&");
}
