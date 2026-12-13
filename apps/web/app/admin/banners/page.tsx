import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminBanners,
  adminCreateBanner,
  adminCreateBannerImage,
  adminDeleteBanner,
  adminDeleteBannerImage,
  adminState,
  adminUpdateBanner,
  adminUpdateBannerImage,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
  fieldLabel,
  input,
  tableHead,
  tableWrap,
  td,
  th,
} from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "البنرات" };

async function run(action: () => Promise<unknown>, back: string) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${back}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath(back);
  redirect(`${back}?ok=1`);
}

/**
 * The banners the storefront shows, and the slides inside each one.
 *
 * The old admin lists the banners with their status; a slide is a row per
 * language inside the banner, with a title, a link and an image path. The image
 * itself lives with the storefront's own files, so a slide points at its path;
 * the order set here is the order a shopper sees.
 */
export default async function BannersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`/admin/banners?error=${encodeURIComponent("اسم البنر مطلوب.")}`);
    await run(() => adminCreateBanner(name), "/admin/banners");
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const status = String(formData.get("status") ?? "") === "1";
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminUpdateBanner(id, { name, status }), "/admin/banners");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteBanner(id), "/admin/banners");
  }

  async function addSlide(formData: FormData) {
    "use server";
    const bannerId = Number(formData.get("bannerId"));
    const title = String(formData.get("title") ?? "").trim();
    const link = String(formData.get("link") ?? "").trim();
    const image = String(formData.get("image") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(bannerId) || image === "") {
      redirect(`/admin/banners?error=${encodeURIComponent("مسار الصورة مطلوب.")}`);
    }
    await run(() => adminCreateBannerImage(bannerId, { title, link, image, sortOrder }), "/admin/banners");
  }

  async function updateSlide(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const title = String(formData.get("title") ?? "").trim();
    const link = String(formData.get("link") ?? "").trim();
    const image = String(formData.get("image") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(id) || image === "") return;
    await run(() => adminUpdateBannerImage(id, { title, link, image, sortOrder }), "/admin/banners");
  }

  async function deleteSlide(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteBannerImage(id), "/admin/banners");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="البنرات" meta="بانرات المتجر وشرائحها: الصورة والرابط والترتيب." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم البنر</span>
            <input name="name" required maxLength={64} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows update={update} remove={remove} addSlide={addSlide} updateSlide={updateSlide} deleteSlide={deleteSlide} />
      </Suspense>
    </div>
  );
}

type Actions = {
  update: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
  addSlide: (formData: FormData) => Promise<void>;
  updateSlide: (formData: FormData) => Promise<void>;
  deleteSlide: (formData: FormData) => Promise<void>;
};

async function Rows(actions: Actions) {
  let rows;
  try {
    ({ rows } = await adminBanners());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم البنر</th>
            <th className={th}>الحالة</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((banner) => (
            <tr key={banner.id}>
              <td className={`${td} text-ink`} data-label="اسم البنر">{banner.name || "—"}</td>
              <td className={td} data-label="الحالة">
                <StatusPill tone={banner.status ? "ok" : "neutral"}>{banner.status ? "مفتوح" : "مقفول"}</StatusPill>
              </td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-3">
                    <form action={actions.update} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={banner.id} />
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم البنر</span>
                        <input name="name" defaultValue={banner.name} maxLength={64} className={`${input} w-52`} />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>الحالة</span>
                        <select name="status" defaultValue={banner.status ? "1" : "0"} className={`${input} w-28`}>
                          <option value="1">مفتوح</option>
                          <option value="0">مقفول</option>
                        </select>
                      </label>
                      <button type="submit" className={btnPrimary}>
                        حفظ
                      </button>
                    </form>

                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className={`${th} text-xs`}>الصورة</th>
                          <th className={`${th} text-xs`}>العنوان</th>
                          <th className={`${th} text-xs`}>الرابط</th>
                          <th className={`${th} text-xs`}>الترتيب</th>
                          <th className={`${th} text-xs`}>اللغة</th>
                          <th className={`${th} text-xs`}> </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {banner.images.map((image) => (
                          <tr key={image.id}>
                            <td className={td}>
                              <form action={actions.updateSlide} className="flex flex-wrap items-center gap-2">
                                <input type="hidden" name="id" value={image.id} />
                                <input name="image" defaultValue={image.image} maxLength={255} placeholder="مسار الصورة" className={`${input} w-44`} dir="ltr" />
                                <input name="title" defaultValue={image.title} maxLength={64} placeholder="العنوان" className={`${input} w-28`} />
                                <input name="link" defaultValue={image.link} maxLength={255} placeholder="الرابط" className={`${input} w-36`} dir="ltr" />
                                <input name="sortOrder" type="number" min={0} defaultValue={image.sortOrder} className={`${input} w-16`} dir="ltr" />
                                <button type="submit" className="text-xs text-brand-700 hover:underline">
                                  حفظ
                                </button>
                              </form>
                            </td>
                            <td className={`${td} text-xs text-muted`}>{image.languageCode || "—"}</td>
                            <td className={td}>
                              <form action={actions.deleteSlide}>
                                <input type="hidden" name="id" value={image.id} />
                                <ConfirmButton label="حذف" message="حذف الشريحة دي؟" />
                              </form>
                            </td>
                          </tr>
                        ))}
                        {banner.images.length === 0 ? (
                          <tr>
                            <td className={`${td} text-muted`} colSpan={3}>
                              مفيش شرائح في البنر ده.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>

                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <form action={actions.addSlide} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="bannerId" value={banner.id} />
                        <input name="image" required maxLength={255} placeholder="مسار الصورة" className={`${input} w-44`} dir="ltr" />
                        <input name="title" maxLength={64} placeholder="العنوان" className={`${input} w-28`} />
                        <input name="link" maxLength={255} placeholder="الرابط (اختياري)" className={`${input} w-36`} dir="ltr" />
                        <input name="sortOrder" type="number" min={0} defaultValue={0} className={`${input} w-16`} dir="ltr" />
                        <button type="submit" className="pb-2 text-xs text-brand-700 hover:underline">
                          إضافة شريحة
                        </button>
                      </form>
                      <form action={actions.remove}>
                        <input type="hidden" name="id" value={banner.id} />
                        <ConfirmButton label="حذف البنر" message={`حذف بنر «${banner.name}» وكل شرائحه؟`} />
                      </form>
                    </div>
                  </div>
                </details>
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className={`${td} text-muted`} colSpan={3}>
                مفيش بانرات لسه.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
