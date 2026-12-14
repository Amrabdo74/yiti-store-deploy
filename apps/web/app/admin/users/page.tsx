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

export const metadata: Metadata = { title: "المدراء" };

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
      <PageHeader title="المدراء" meta="حسابات لوحة التحكم وصلاحياتها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Users userGroups={groups} />
      </Suspense>
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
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

/** The account's own details, as the old editor carries them. */
async function saveDetails(formData: FormData) {
  "use server";
  const id = Number(formData.get("id"));
  const firstname = String(formData.get("firstname") ?? "").trim();
  const lastname = String(formData.get("lastname") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const userGroupId = Number(formData.get("userGroupId"));
  if (!Number.isInteger(id)) return;
  try {
    await adminUpdateUser(id, {
      ...(firstname !== "" ? { firstname } : {}),
      ...(lastname !== "" ? { lastname } : {}),
      ...(email !== "" ? { email } : {}),
      ...(Number.isInteger(userGroupId) ? { userGroupId } : {}),
    });
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`/admin/users?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?ok=1");
}

/** The date as MySQL wrote it; a missing or zero date prints as a dash. */
function addedOn(value: string): string {
  if (!value || value.startsWith("0000")) return "—";
  return value.slice(0, 10);
}

async function Users({ userGroups }: { userGroups: { id: number; name: string }[] }) {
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
            <th className={th}>اسم المستخدم</th>
            <th className={th}>الحالة</th>
            <th className={th}>تاريخ الاضافة</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((user) => (
            <tr key={user.id} className={trHover}>
              <td className={`${td} text-ink`} data-label="اسم المستخدم">
                <p className="font-medium">{user.username}</p>
                <p className="text-xs text-muted">{user.name}</p>
              </td>
              <td className={td} data-label="الحالة">
                <StatusPill tone={user.status ? "ok" : "neutral"}>{user.status ? "مفعّل" : "موقوف"}</StatusPill>
              </td>
              <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">
                {addedOn(user.dateAdded)}
              </td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700 hover:underline">تحرير</summary>
                  <div className="mt-2 space-y-2">
                    <form action={saveDetails} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={user.id} />
                      <label className="space-y-1">
                        <span className={fieldLabel}>الاسم الاول</span>
                        <input name="firstname" defaultValue={user.name.split(" ")[0] ?? ""} maxLength={32} className={`${input} w-32`} />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم العائلة</span>
                        <input
                          name="lastname"
                          defaultValue={user.name.split(" ").slice(1).join(" ")}
                          maxLength={32}
                          className={`${input} w-32`}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>البريد الالكتروني</span>
                        <input name="email" type="email" defaultValue={user.email} className={`${input} w-52`} dir="ltr" />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>مجموعة المدير</span>
                        <select name="userGroupId" defaultValue={user.groupId} className={`${input} w-40`}>
                          {userGroups.map((group) => (
                            <option key={group.id} value={group.id}>
                              {group.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" className={btnPrimary}>
                        حفظ
                      </button>
                    </form>
                    <form action={toggleUser} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={user.id} />
                      <input type="hidden" name="status" value={user.status ? "0" : "1"} />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        {user.status ? "إيقاف" : "تفعيل"}
                      </button>
                    </form>
                    <form action={changePassword} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={user.id} />
                      <input
                        name="password"
                        type="password"
                        minLength={8}
                        placeholder="كلمة مرور جديدة (٨ حروف على الأقل)"
                        className={`${input} w-48`}
                        dir="ltr"
                      />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        تغيير
                      </button>
                    </form>
                    <form action={removeUser}>
                      <input type="hidden" name="id" value={user.id} />
                      <ConfirmButton label="حذف" message="حذف حساب المستخدم ده؟" />
                    </form>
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
