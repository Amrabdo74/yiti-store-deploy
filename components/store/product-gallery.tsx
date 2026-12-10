"use client";

import { useState } from "react";
import { productImageUrl } from "@/lib/images";
import { cn } from "@/lib/cn";

/**
 * Product images: one large frame plus thumbnails. Client-side because the
 * selected image is transient UI state, nothing the server needs to know.
 */
export function ProductGallery({ name, images }: { name: string; images: string[] }) {
  const [selected, setSelected] = useState(0);
  const list = images.map((image) => productImageUrl(image)).filter((url): url is string => Boolean(url));
  const current = list[selected] ?? null;

  if (list.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-[var(--radius-card)] border border-line bg-gradient-to-br from-brand-50 to-canvas text-4xl font-semibold text-brand-300">
        {name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current ?? list[0]}
          alt={name}
          className="aspect-square w-full bg-canvas object-cover"
        />
      </div>

      {list.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {list.map((url, index) => (
            <li key={url + index} className="shrink-0">
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`صورة ${index + 1}`}
                aria-current={index === selected ? "true" : undefined}
                className={cn(
                  "block h-16 w-16 overflow-hidden rounded-[var(--radius-control)] border transition-colors",
                  index === selected ? "border-brand-600" : "border-line hover:border-line-strong",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
