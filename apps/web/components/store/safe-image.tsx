"use client";

import { useState } from "react";
import { siteConfig } from "@/lib/site";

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
}: {
  src: string | null;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
  logoClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={fallbackClassName}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={siteConfig.logo} alt="" className={logoClassName} aria-hidden="true" />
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
