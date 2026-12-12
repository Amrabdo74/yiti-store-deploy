"use client";

import { useState } from "react";

/**
 * An image that always shows something.
 *
 * Catalogue images are paths into the old store's media folder, and a path can
 * be missing, or point at a file the host no longer serves. Either way the
 * frame keeps its size and shows the store's own logo instead of a broken-image
 * icon or an empty box.
 */
export function SafeImage({
  src,
  alt = "",
  className,
  fallbackClassName = "flex h-full w-full items-center justify-center bg-canvas",
  logoClassName = "h-1/2 w-1/2 object-contain opacity-60",
  fallbackLabel,
}: {
  src: string | null;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
  logoClassName?: string;
  /** A short line under the mark, so an empty frame reads as "no picture". */
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={fallbackClassName}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={logoClassName} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 16-5-5-9 9" />
        </svg>
        {fallbackLabel ? <span className="text-[11px] text-ink-soft">{fallbackLabel}</span> : null}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
