"use client";

import { useEffect, useState } from "react";

/**
 * The old product page's "Product Sharing" row: the same networks it lists
 * (Facebook, Telegram, X, WhatsApp) plus a copy-link action. The URL is read
 * from the browser so every locale and host shares the page it is on.
 */
const NETWORKS = [
  {
    key: "facebook",
    label: "Facebook",
    href: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    key: "telegram",
    label: "Telegram",
    href: (url: string, title: string) =>
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
  },
  {
    key: "x",
    label: "X",
    href: (url: string, title: string) =>
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    href: (url: string, title: string) =>
      `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
  },
];

const itemClass =
  "rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-soft transition-colors hover:border-line-strong hover:text-ink";

export function ProductShare({ title }: { title: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(window.location.href);
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted">Product Sharing</span>
      {NETWORKS.map((network) =>
        url ? (
          <a
            key={network.key}
            href={network.href(url, title)}
            target="_blank"
            rel="noopener noreferrer"
            className={itemClass}
          >
            {network.label}
          </a>
        ) : (
          <span key={network.key} className={itemClass} aria-hidden="true">
            {network.label}
          </span>
        ),
      )}
      {url ? (
        <button
          type="button"
          className={itemClass}
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      ) : null}
    </div>
  );
}
