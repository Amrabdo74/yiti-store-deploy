import { productImageUrl } from "@/lib/images";
import { btnPrimary, btnSecondary, SectionTitle } from "../ui";

type ImageRow = { id: number; url: string };

type Props = {
  images: ImageRow[];
  mainImage: string | null;
  upload: (formData: FormData) => Promise<void>;
  setPrimary: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
  move: (formData: FormData) => Promise<void>;
  note?: string | null;
};

/**
 * The product gallery.
 *
 * Every control is its own small form posting one server action, so the page
 * works without any client JavaScript: upload, pick the main picture, reorder
 * with the arrows, and delete. The order sent to the API is always the full
 * list as it appears on screen, which is what the storefront renders.
 */
export function ProductImages({ images, mainImage, upload, setPrimary, remove, move, note }: Props) {
  const order = images.map((image) => image.id).join(",");

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <SectionTitle>صور المنتج</SectionTitle>
        <span className="text-xs text-muted">{images.length} صورة</span>
      </div>

      <div className="space-y-3 p-3.5">
        {note ? <p className="text-xs text-ink-soft">{note}</p> : null}

        {images.length === 0 ? (
          <p className="rounded-[var(--radius-control)] border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
            مفيش صور للمنتج ده. ارفع صورة واحدة على الأقل.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((image, index) => {
              const url = productImageUrl(image.url);
              const isMain = mainImage !== null && image.url === mainImage;
              return (
                <li key={image.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line">
                  <div className="relative aspect-square bg-surface-2">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt="" className="size-full object-cover" loading="lazy" />
                    ) : null}
                    {isMain ? (
                      <span className="absolute start-2 top-2 rounded-full bg-brand-800 px-2 py-0.5 text-[11px] font-medium text-white">
                        الصورة الأساسية
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-2 py-1.5">
                    {isMain ? null : (
                      <form action={setPrimary}>
                        <input type="hidden" name="imageId" value={image.id} />
                        <button type="submit" className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft hover:border-brand-300 hover:text-brand-800">
                          أساسية
                        </button>
                      </form>
                    )}
                    <form action={move}>
                      <input type="hidden" name="imageId" value={image.id} />
                      <input type="hidden" name="order" value={order} />
                      <input type="hidden" name="dir" value="up" />
                      <button
                        type="submit"
                        disabled={index === 0}
                        className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft disabled:opacity-40"
                        aria-label="تحريك لأعلى"
                      >
                        ↑
                      </button>
                    </form>
                    <form action={move}>
                      <input type="hidden" name="imageId" value={image.id} />
                      <input type="hidden" name="order" value={order} />
                      <input type="hidden" name="dir" value="down" />
                      <button
                        type="submit"
                        disabled={index === images.length - 1}
                        className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft disabled:opacity-40"
                        aria-label="تحريك لأسفل"
                      >
                        ↓
                      </button>
                    </form>
                    <form action={remove}>
                      <input type="hidden" name="imageId" value={image.id} />
                      <button type="submit" className="rounded-full border border-accent-200 px-2 py-0.5 text-[11px] text-accent-600 hover:bg-accent-100/60">
                        حذف
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <form action={upload} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <input
            type="file"
            name="images"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            required
            className="text-xs text-ink-soft"
          />
          <button type="submit" className={btnPrimary}>
            رفع الصور
          </button>
          <span className="text-[11px] text-muted">JPG أو PNG أو WebP، لحد ٦ ميجا للصورة.</span>
          <a href="/admin/products" className={`${btnSecondary} ms-auto`}>
            رجوع
          </a>
        </form>
      </div>
    </section>
  );
}
