import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateVoucher,
  adminDeleteVoucher,
  adminSetVoucherStatus,
  adminState,
  adminVouchers,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th, trHover } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "كروت الهدايا" };

const BACK = "/admin/vouchers";

function fail(failure: unknown): never {
  if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
  throw failure;
}

function money(value: number): string {
  return value.toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * The gift vouchers the store has issued.
 *
 * A voucher is a code with an amount, a sender and a receiver; what has been
 * spent from it is its history. One that has been spent from cannot be deleted,
 * only switched off, so the record of the spend stays.
 */
export default async function VouchersPage({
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
    try {
      await adminCreateVoucher({
        fromName: String(formData.get("fromName") ?? "").trim(),
        fromEmail: String(formData.get("fromEmail") ?? "").trim(),
        toName: String(formData.get("toName") ?? "").trim(),
        toEmail: String(formData.get("toEmail") ?? "").trim(),
        amount: Number(formData.get("amount") ?? 0),
        themeId: Number(formData.get("themeId") ?? 0),
        message: String(formData.get("message") ?? "").trim(),
      });
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function toggle(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status") ?? "") === "1";
    if (!Number.isInteger(id)) return;
    try {
      await adminSetVoucherStatus(id, status);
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
      await adminDeleteVoucher(id);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="كروت الهدايا" meta="الكروت اللي المتجر أصدرها، وقيمتها والمتبقي منها. الكارت اللي اتصرف منه بيتقفل ومش بيتحذف." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body create={create} toggle={toggle} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Body({
  create,
  toggle,
  remove,
}: {
  create: (formData: FormData) => Promise<void>;
  toggle: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let data;
  try {
    data = await adminVouchers();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">كارت جديد</h2>
        <form action={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className={fieldLabel}>من (الاسم)</span>
            <input name="fromName" required maxLength={64} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>من (الإيميل)</span>
            <input name="fromEmail" type="email" required maxLength={96} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>إلى (الاسم)</span>
            <input name="toName" required maxLength={64} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>إلى (الإيميل)</span>
            <input name="toEmail" type="email" required maxLength={96} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>المبلغ</span>
            <input name="amount" type="number" min="1" step="0.01" required className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القالب</span>
            <select name="themeId" className={input} defaultValue={String(data.themes[0]?.id ?? "")} required>
              {data.themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className={fieldLabel}>رسالة (اختياري)</span>
            <input name="message" maxLength={1000} className={input} />
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              إصدار الكارت
            </button>
          </div>
        </form>
      </section>

      {data.rows.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">مفيش كروت هدايا لسه.</div>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الرمز</th>
                <th className={th}>من</th>
                <th className={th}>إلى</th>
                <th className={th}>المبلغ</th>
                <th className={th}>القالب</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td} data-label="الرمز">
                    <p className="font-mono text-xs text-ink" dir="ltr">
                      {row.code}
                    </p>
                    <p className="text-xs text-muted">#{row.id}</p>
                  </td>
                  <td className={td} data-label="من">
                    <p className="text-ink">{row.fromName}</p>
                    <p className="text-xs text-muted" dir="ltr">{row.fromEmail}</p>
                  </td>
                  <td className={td} data-label="إلى">
                    <p className="text-ink">{row.toName}</p>
                    <p className="text-xs text-muted" dir="ltr">{row.toEmail}</p>
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="المبلغ">
                    {money(row.amount)}
                  </td>
                  <td className={`${td} text-xs text-ink-soft`} data-label="القالب">{row.themeName || "—"}</td>
                  <td className={td} data-label="الحالة">
                    {row.status ? <StatusPill tone="ok">مفتوح</StatusPill> : <StatusPill tone="neutral">مقفول</StatusPill>}
                  </td>
                  <td className={`${td} text-xs text-muted`} dir="ltr" data-label="تاريخ الإضافة">
                    {row.dateAdded.slice(0, 10)}
                  </td>
                  <td className={td} data-label="تحرير">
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
                        <ConfirmButton label="حذف" message={`حذف الكارت «${row.code}»؟`} />
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
