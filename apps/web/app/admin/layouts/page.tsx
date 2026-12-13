import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminAddLayoutRoute,
  adminCreateLayout,
  adminDeleteLayout,
  adminDeleteLayoutRoute,
  adminLayouts,
  adminRenameLayout,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "صفحات" };

const BACK = "/admin/layouts";

function fail(failure: unknown): never {
  if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
  throw failure;
}

/**
 * The layouts the store's pages are built from.
 *
 * A layout is a name and the pages it covers; a product can also be pointed at
 * one. The routes are edited here, and the modules a layout carries are shown as
 * they stand: a position belongs to the theme, and a wrong one would drop the
 * module without a word.
 */
export default async function LayoutsPage({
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
    if (name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم الليّاوت مطلوب.")}`);
    try {
      await adminCreateLayout(name);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function rename(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    try {
      await adminRenameLayout(id, name);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      await adminDeleteLayout(id);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function addRoute(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const route = String(formData.get("route") ?? "").trim();
    const storeId = Number(formData.get("storeId") ?? 0);
    if (!Number.isInteger(id)) return;
    try {
      await adminAddLayoutRoute(id, route, Number.isInteger(storeId) ? storeId : 0);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function removeRoute(formData: FormData) {
    "use server";
    const routeId = Number(formData.get("routeId"));
    if (!Number.isInteger(routeId)) return;
    try {
      await adminDeleteLayoutRoute(routeId);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="الليّاوتس"
        meta="الليّاوت هو شكل الصفحة والصفحات اللي بيغطيها. المنتج ممكن يتوجّه لليّاوت خاص بيه من صفحته."
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم التخطيط</span>
            <input name="name" required maxLength={64} className={input} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows rename={rename} remove={remove} addRoute={addRoute} removeRoute={removeRoute} />
      </Suspense>
    </div>
  );
}

async function Rows({
  rename,
  remove,
  addRoute,
  removeRoute,
}: {
  rename: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
  addRoute: (formData: FormData) => Promise<void>;
  removeRoute: (formData: FormData) => Promise<void>;
}) {
  let data;
  try {
    data = await adminLayouts();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم التخطيط</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.rows.map((layout) => (
            <tr key={layout.id}>
              <td className={`${td} text-ink`} data-label="اسم التخطيط">{layout.name || "—"}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <form action={rename} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={layout.id} />
                        <label className="space-y-1">
                          <span className={fieldLabel}>اسم التخطيط</span>
                          <input name="name" defaultValue={layout.name} maxLength={64} className={`${input} w-56`} />
                        </label>
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={layout.id} />
                        <ConfirmButton label="حذف الليّاوت" message={`حذف الليّاوت «${layout.name}»؟`} />
                      </form>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <h3 className="mb-2 text-sm font-semibold text-ink">الصفحات ({layout.routes.length})</h3>
                        {layout.routes.length === 0 ? (
                          <p className="text-xs text-muted">مفيش صفحات مربوطة بالليّاوت ده.</p>
                        ) : (
                          <ul className="space-y-1">
                            {layout.routes.map((route) => (
                              <li
                                key={route.id}
                                className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-line px-2 py-1.5"
                              >
                                <span className="text-xs text-ink-soft" dir="ltr">
                                  {route.route === "" ? "(الرئيسية)" : route.route}
                                </span>
                                <span className="flex items-center gap-2">
                                  <StatusPill tone="neutral">{route.storeName}</StatusPill>
                                  <form action={removeRoute}>
                                    <input type="hidden" name="routeId" value={route.id} />
                                    <ConfirmButton
                                      label="حذف"
                                      message={`حذف الصفحة «${route.route || "الرئيسية"}» من الليّاوت؟`}
                                    />
                                  </form>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <form action={addRoute} className="mt-3 flex flex-wrap items-end gap-2">
                          <input type="hidden" name="id" value={layout.id} />
                          <label className="space-y-1">
                            <span className={fieldLabel}>صفحة جديدة</span>
                            <input
                              name="route"
                              placeholder="product/category"
                              maxLength={64}
                              className={`${input} w-44`}
                              dir="ltr"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className={fieldLabel}>المتجر</span>
                            <select name="storeId" className={input} defaultValue="0">
                              {data.stores.map((store) => (
                                <option key={store.id} value={store.id}>
                                  {store.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button type="submit" className="pb-2 text-xs text-brand-700 hover:underline">
                            إضافة
                          </button>
                        </form>
                      </div>

                      <div>
                        <h3 className="mb-2 text-sm font-semibold text-ink">الموديولات ({layout.modules.length})</h3>
                        {layout.modules.length === 0 ? (
                          <p className="text-xs text-muted">مفيش موديولات على الليّاوت ده.</p>
                        ) : (
                          <table className="w-full text-xs">
                            <thead className={tableHead}>
                              <tr>
                                <th className={th}>الموديول</th>
                                <th className={th}>المكان</th>
                                <th className={th}>الترتيب</th>
                              </tr>
                            </thead>
                            <tbody>
                              {layout.modules.map((module) => (
                                <tr key={module.id}>
                                  <td className={td}>
                                    <span className="text-ink">{module.name}</span>
                                    <span className="ms-1 text-muted" dir="ltr">
                                      ({module.code})
                                    </span>
                                  </td>
                                  <td className={`${td} text-ink-soft`} dir="ltr">
                                    {module.position}
                                  </td>
                                  <td className={`${td} text-ink-soft`}>{module.sortOrder}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                        <p className="mt-2 text-xs text-muted">
                          مكان الموديول وترتيبه بيتقروا من الليّاوت نفسه ومش بيتعدلوا من هنا.
                        </p>
                      </div>
                    </div>
                  </div>
                </details>
              </td>
            </tr>
          ))}
          {data.rows.length === 0 ? (
            <tr>
              <td className={`${td} text-muted`} colSpan={2}>
                مفيش تخطيطات لسه.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
