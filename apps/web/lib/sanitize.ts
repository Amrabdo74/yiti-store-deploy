import sanitizeHtml from "sanitize-html";

/**
 * Product descriptions come from the old OpenCart database, where sellers
 * (the store is multi-vendor) could paste arbitrary HTML. They are rendered as
 * HTML, so everything that can execute or load remote code is stripped first:
 * only a small set of formatting tags and safe attributes survives.
 */
const ALLOWED_TAGS = [
  "p", "br", "hr", "span", "div",
  "strong", "b", "em", "i", "u", "s", "small", "sub", "sup",
  "ul", "ol", "li", "dl", "dt", "dd",
  "h2", "h3", "h4", "h5", "h6",
  "blockquote", "table", "thead", "tbody", "tr", "th", "td", "caption",
  "a", "img",
];

export function sanitizeDescription(html: string): string {
  if (!html) return "";

  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      span: ["dir"],
      div: ["dir"],
      p: ["dir"],
    },
    // No data:, javascript: or relative-to-protocol trickery in links or images.
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href", "src"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
    },
  });
}
