import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminAddApiIp,
  adminApiUsers,
  adminCreateApiUser,
  adminDeleteApiIp,
  adminDeleteApiUser,
  adminRegenerateApiKey,
  adminSetApiUserStatus,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th, trHover } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "مستخدمو API" };

const BACK = "/admin/api-users";

function fail(failure: unknown): never {
  if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
  throw failure;
}

/**
 * The API users the store lets in.
 *
 * A user is a name and a key, plus the addresses allowed to use it. The key is
 * shown shortened; regenerating it is how a leaked key is replaced, and the old
 * one stops working at once.
 */
export default async function ApiUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; key?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error, key } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    try {
      const created = await adminCreateApiUser(
        String(formData.get("username") ?? "").trim(),
        String(formData.get("ip") ?? "").trim(),
      );
      revalidatePath(BACK);
      redirect(`${BACK}?ok=1&key=${encodeURIComponent(created.key)}`);
    } catch (failure) {
      fail(failure);
    }
  }

  async function toggle(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status") ?? "") === "1";
    if (!Number.isInteger(id)) return;
    try {
      await adminSetApiUserStatus(id, status);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function regenerate(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      const next = await adminRegenerateApiKey(id);
      revalidatePath(BACK);
      redirect(`${BACK}?ok=1&key=${encodeURIComponent(next.key)}`);
    } catch (failure) {
      fail(failure);
    }
  }

  async function addIp(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const ip = String(formData.get("ip") ?? "").trim();
    if (!Number.isInteger(id)) return;
    try {
      await adminAddApiIp(id, ip);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function removeIp(formData: FormData) {
    "use server";
    const ipId = Number(formData.get("ipId"));
    if (!Number.isInteger(ipId)) return;
    try {
      await adminDeleteApiIp(ipId);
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
      await adminDeleteApiUser(id);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="مستخدمو API" meta="المستخدمون اللي بيوصلوا لبيانات المتجر من بره، والعناوين المسموح لها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}
      {key ? (
        <div className="rounded-[var(--radius-card)] border border-warn-100 bg-warn-100 p-3 text-xs text-warn-700">
          المفتاح: <span className="font-mono" dir="ltr">{key}</span> — انسخه دلوقتي، الصفحة بتعرضه هنا بعد الإنشاء أو التغيير بس.
        </div>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">مستخدم جديد</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المستخدم</span>
            <input name="username" required maxLength={64} className={`${input} w-56`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>عنوان IP (اختياري)</span>
            <input name="ip" maxLength={40} placeholder="0.0.0.0" className={`${input} w-40`} dir="ltr" />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows toggle={toggle} regenerate={regenerate} addIp={addIp} removeIp={removeIp} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  toggle,
  regenerate,
  addIp,
  removeIp,
  remove,
}: {
  toggle: (formData: FormData) => Promise<void>;
  regenerate: (formData: FormData) => Promise<void>;
  addIp: (formData: FormData) => Promise<void>;
  removeIp: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let data;
  try {
    data = await adminApiUsers();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (data.rows.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">
        مفيش مستخدمين API.
      </div>
    );
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم المستخدم API</th>
            <th className={th}>الحالة</th>
            <th className={th}>تاريخ الاضافة</th>
            <th className={th}>تاريخ التعديل</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.id} className={trHover}>
              <td className={td} data-label="اسم المستخدم API">
                <p className="font-medium text-ink" dir="ltr">
                  {row.username}
                </p>
                <p className="text-xs text-muted">#{row.id}</p>
              </td>
              <td className={td} data-label="الحالة">{row.status ? <StatusPill tone="ok">مفتوح</StatusPill> : <StatusPill tone="neutral">مقفول</StatusPill>}</td>
              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">{row.dateAdded.slice(0, 10)}</td>
              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">{row.dateModified.slice(0, 10)}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-ink-soft" dir="ltr">
                        {row.key.slice(0, 6)}…{row.key.slice(-4)}
                      </span>
                      <form action={regenerate}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className="text-xs text-brand-700 hover:underline">
                          مفتاح جديد
                        </button>
                      </form>
                    </div>
                    <ul className="space-y-1">
                      {row.ips.map((entry) => (
                        <li key={entry.id} className="flex items-center gap-2 text-xs text-ink-soft">
                          <span dir="ltr" className="font-mono">
                            {entry.ip}
                          </span>
                          <form action={removeIp}>
                            <input type="hidden" name="ipId" value={entry.id} />
                            <button type="submit" className="text-xs text-danger-700 hover:underline">
                              حذف
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                    <form action={addIp} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="ip" maxLength={40} placeholder="عنوان جديد" className={`${input} w-32`} dir="ltr" />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        إضافة
                      </button>
                    </form>
                    <div className="flex items-center gap-3">
                      <form action={toggle}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="status" value={row.status ? "0" : "1"} />
                        <button type="submit" className="text-xs text-brand-700 hover:underline">
                          {row.status ? "اقفله" : "افتحه"}
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={row.id} />
                        <ConfirmButton label="حذف" message={`حذف المستخدم «${row.username}»؟`} />
                      </form>
                    </div>
                  </div>
                </details>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
