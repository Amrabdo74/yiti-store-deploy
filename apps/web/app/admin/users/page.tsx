import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateUser,
  adminDeleteUser,
  adminState,
  adminUpdateUser,
  adminUserGroups,
  adminUsers,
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
  trHover,
} from "../ui";
import { ConfirmButton } from "./confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "المستخدمون" };

/** Creates an account, or reports why it could not be created. */
async function createUser(formData: FormData) {
  "use server";
  const body = {
    username: String(formData.get("username") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    firstname: String(formData.get("firstname") ?? "").trim(),
    lastname: String(formData.get("lastname") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    userGroupId: Number(formData.get("userGroupId")) > 0 ? Number(formData.get("userGroupId")) : undefined,
  };
  try {
    await adminCreateUser(body);
  } catch (error) {
    if (error instanceof ApiError) redirect(`/admin/users?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?ok=1");
}

/** Switches an account on or off. */
async function toggleUser(formData: FormData) {
  "use server";
  const id = Number(formData.get("id"));
  const status = String(formData.get("status")) === "1";
  if (!Number.isInteger(id)) return;
  await adminUpdateUser(id, { status });
  revalidatePath("/admin/users");
}

/** Sets a new password for one account. */
async function changePassword(formData: FormData) {
  "use server";
  const id = Number(formData.get("id"));
  const password = String(formData.get("password") ?? "");
  if (!Number.isInteger(id) || password.length < 8) {
    redirect(`/admin/users?error=${encodeURIComponent("كلمة المرور ٨ حروف على الأقل.")}`);
  }
  try {
    await adminUpdateUser(id, { password });
  } catch (error) {
    if (error instanceof ApiError) redirect(`/admin/users?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?ok=1");
}

async function removeUser(formData: FormData) {
  "use server";
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  try {
    await adminDeleteUser(id);
  } catch (error) {
    if (error instanceof ApiError) redirect(`/admin/users?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?ok=1");
}

/**
 * The store's admin accounts.
 *
 * They are the old store's own oc_user rows, so an account created here signs
 * into the same place an old one does. Only the administrator group reaches
 * this page at all: the API answers 403 to anyone else.
 */
export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;
  // The groups a new account can join; the old admin's own user form carries the
  // same list, and without it every account lands in the administrator group.
  const groups = await adminUserGroups().catch(() => []);

  return (
    <div className="space-y-6">
      <PageHeader title="المستخدمون" meta="حسابات لوحة التحكم وصلاحياتها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Users />
      </Suspense>
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة مستخدم</h2>
        <form action={createUser} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المستخدم</span>
            <input name="username" required minLength={3} maxLength={20} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>كلمة المرور</span>
            <input name="password" type="password" required minLength={8} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>البريد الإلكتروني</span>
            <input name="email" type="email" required className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم الأول</span>
            <input name="firstname" required className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم الأخير</span>
            <input name="lastname" required className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>المجموعة</span>
            <select name="userGroupId" className={input} defaultValue="">
              <option value="">— بدون تغيير —</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              إضافة
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

async function Users() {
  let rows;
  try {
    ({ rows } = await adminUsers());
  } catch (error) {
    if (error instanceof ApiError) {
      return <ErrorNote>{error.status === 403 ? "الصفحة دي لمدير النظام بس." : error.message}</ErrorNote>;
    }
    throw error;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>المستخدم</th>
            <th className={th}>البريد</th>
            <th className={th}>المجموعة</th>
            <th className={th}>الحالة</th>
            <th className={th}>كلمة مرور جديدة</th>
            <th className={th}> </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((user) => (
            <tr key={user.id} className={trHover}>
              <td className={td} data-label="المستخدم">
                <p className="font-medium text-ink">{user.name || user.username}</p>
                <p className="text-xs text-muted" dir="ltr">
                  {user.username}
                </p>
              </td>
              <td className={`${td} text-ink-soft`} dir="ltr" data-label="البريد">
                {user.email}
              </td>
              <td className={`${td} text-ink-soft`} data-label="المجموعة">{user.group}</td>
              <td className={td} data-label="الحالة">
                <form action={toggleUser} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={user.id} />
                  <input type="hidden" name="status" value={user.status ? "0" : "1"} />
                  <StatusPill tone={user.status ? "ok" : "neutral"}>{user.status ? "مفعّل" : "موقوف"}</StatusPill>
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    {user.status ? "إيقاف" : "تفعيل"}
                  </button>
                </form>
              </td>
              <td className={td} data-label="كلمة مرور جديدة">
                <form action={changePassword} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={user.id} />
                  <input name="password" type="password" minLength={8} placeholder="٨ حروف على الأقل" className={`${input} w-40`} dir="ltr" />
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    تغيير
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={removeUser}>
                  <input type="hidden" name="id" value={user.id} />
                  <ConfirmButton label="حذف" message="حذف حساب المستخدم ده؟" />
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
