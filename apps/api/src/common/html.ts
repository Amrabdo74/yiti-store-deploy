/**
 * Decode HTML entities once.
 *
 * Sellers pasted already-escaped HTML into the description field, so the stored
 * text holds `&lt;ul class=&quot;...&quot;&gt;` where it means `<ul class="...">`.
 * The storefront needs the markup, so it is decoded on the read path, one level
 * only. The database keeps exactly what the seller stored, and calling the
 * endpoint twice returns the same text because the source is always the stored
 * column, never the decoded output.
 */
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  bull: "•",
  middot: "·",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  times: "×",
  divide: "÷",
};

const ENTITY = /&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]{1,31});/g;

export function decodeEntitiesOnce(value: string): string {
  if (!value || !value.includes("&")) return value;

  return value.replace(ENTITY, (match, body: string) => {
    if (body.startsWith("#")) {
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
      return String.fromCodePoint(code);
    }
    // Unknown names stay as they are: an entity we do not know is more likely
    // seller text than markup.
    return NAMED[body.toLowerCase()] ?? match;
  });
}

/** The text of an HTML description, trimmed to a readable excerpt. */
export function plainText(html: string, maxLength = 200): string {
  const text = decodeEntitiesOnce(decodeEntitiesOnce(html))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}
