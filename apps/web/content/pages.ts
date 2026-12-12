import raw from "./old-site-pages.json";

/**
 * The old store's information pages, kept verbatim.
 *
 * The text is captured from the live OpenCart site (see
 * content/old-site-pages.json) because the brief is to keep the same words and
 * change only the design. Editing copy here is a content decision, not a code
 * one: the store owner's text is the source of truth.
 */
type RawPage = { title: string; body: string };

const INFORMATION_IDS: Record<number, string> = {
  4: "about",
  6: "delivery",
  3: "privacy",
  5: "terms",
  9: "returns",
  7: "faq",
};

function idFromUrl(url: string): number | null {
  const match = /information_id=(\d+)/.exec(url);
  return match ? Number(match[1]) : null;
}

const bySlug = new Map<string, RawPage>();
for (const [url, page] of Object.entries(raw.pages as Record<string, RawPage>)) {
  const id = idFromUrl(url);
  if (id === null) continue;
  const slug = INFORMATION_IDS[id];
  if (slug) bySlug.set(slug, page);
}

export type ContentBlock =
  | { kind: "heading"; level: 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] };

export type InfoPage = {
  slug: string;
  /** The browser title the old store used, which is the English wording. */
  titleEn: string;
  title: string;
  blocks: ContentBlock[];
  /** The captured pages are English; the page body renders left-to-right. */
  direction: "ltr" | "rtl";
};

/** Turns the captured text into blocks the page can render. */
function toBlocks(body: string, title: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let list: string[] = [];

  const flushList = () => {
    if (list.length > 0) {
      blocks.push({ kind: "list", items: list });
      list = [];
    }
  };

  for (const line of body.split("\n")) {
    const text = line.trim();
    if (!text) {
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(text);
    if (heading) {
      flushList();
      const level = heading[1].length;
      const headingText = heading[2].trim();
      // The captured body repeats the page title as its first heading.
      if (level === 1 && headingText.toLowerCase() === title.toLowerCase()) continue;
      blocks.push({ kind: "heading", level: level >= 3 ? 3 : 2, text: headingText });
      continue;
    }
    if (/^[-*]\s+/.test(text)) {
      list.push(text.replace(/^[-*]\s+/, ""));
      continue;
    }
    flushList();
    blocks.push({ kind: "paragraph", text });
  }
  flushList();

  // Some captured pages repeat the title as a plain first line.
  const first = blocks[0];
  if (first && first.kind === "paragraph" && first.text.toLowerCase() === title.toLowerCase()) {
    blocks.shift();
  }
  return blocks;
}

/**
 * Pages that exist on the old store with a title and no body: their content was
 * a Journal3 gallery module with no text. They stay in the footer and render
 * as title-only pages rather than carrying invented copy.
 */
const TITLE_ONLY_SLUGS = new Set(["faq"]);

/**
 * The heading the old store actually prints on each page, taken from its own
 * <h1>. The captured "title" is the browser title, which the old store kept in
 * English even on its Arabic pages.
 */
const HEADINGS: Record<string, string> = {
  privacy: "سياسة الخصوصية",
  about: "من نحن",
  terms: "الأحكام والشروط",
  delivery: "الشحن والتوصيل",
  returns: "الاستبدال والإرجاع",
  faq: "أسئلة مكررة",
};

/**
 * The old store's own page titles, with its spelling mistakes corrected.
 * Everything else stays exactly as the owner wrote it.
 */
const TITLE_FIXES: Record<string, string> = {
  "سياسية الخصوصية": "سياسة الخصوصية",
};

/** The same correction for a title that came from the live information table. */
export function fixedTitle(title: string): string {
  return TITLE_FIXES[title.trim()] ?? title;
}

export function getInfoPage(slug: string): InfoPage | null {
  const page = bySlug.get(slug);
  if (!page) return null;
  return {
    slug,
    titleEn: page.title,
    title: HEADINGS[slug] ?? TITLE_FIXES[page.title] ?? page.title,
    blocks: TITLE_ONLY_SLUGS.has(slug) ? [] : toBlocks(page.body, page.title),
    direction: /[\u0600-\u06FF]/.test(page.body) ? "rtl" : "ltr",
  };
}

export const INFO_PAGE_SLUGS = [...bySlug.keys()];

/** The OpenCart information id behind a slug, so the page can read the live row. */
export function getInfoPageId(slug: string): number | null {
  for (const [id, mapped] of Object.entries(INFORMATION_IDS)) {
    if (mapped === slug) return Number(id);
  }
  return null;
}

/** Turns the captured text body into the blocks the page renders. */
export function blocksFromBody(body: string, title: string): ContentBlock[] {
  return toBlocks(body, title);
}

/**
 * The store's information pages hold Word-pasted HTML, complete with <style>
 * blocks. This reads the structure (headings, list items, paragraphs) and drops
 * everything that is markup, so the page shows the words and not the CSS.
 */
function htmlToText(html: string): string {
  // Some rows hold the markup escaped (&lt;div&gt;), so the entities are turned
  // back into tags before the structure is read. &amp; stays last, otherwise a
  // double-encoded tag would decode only halfway.
  const decoded = html
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/gi, " ");

  const stripped = decoded
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<o:p[\s\S]*?<\/o:p>/gi, " ")
    .replace(/<\/?o:p[^>]*>/gi, " ");

  const withBreaks = stripped
    .replace(/<h1[^>]*>/gi, "\n# ")
    .replace(/<h2[^>]*>/gi, "\n## ")
    .replace(/<h3[^>]*>/gi, "\n### ")
    .replace(/<h[4-6][^>]*>/gi, "\n## ")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|li|ul|ol|tr|table|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  // The old store's rows are escaped twice over in places: "&amp;nbsp;" is a
  // space that was escaped once too often. One more pass after the ampersand is
  // turned back into a character is what makes it a space again.
  return withBreaks
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ");
}

/** Blocks for an information page read from the store's own table. */
export function blocksFromHtml(html: string, title: string): ContentBlock[] {
  return toBlocks(htmlToText(html), title);
}
