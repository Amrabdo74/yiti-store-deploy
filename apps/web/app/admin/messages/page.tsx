import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { adminDeleteMessage, adminMessages, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { EmptyState, ErrorNote, PageHeader, tableHead, tableWrap, td, th, trHover } from "../ui";
import { DeleteMessage } from "./delete-message";

export const instant = false;

export const metadata: Metadata = { title: "الرسائل" };

/** Deletes one message, then reloads the list it was in. */
async function deleteMessage(formData: FormData) {
  "use server";
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await adminDeleteMessage(id);
  revalidatePath("/admin/messages");
}

function dateLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" }).format(date);
}

/**
 * The messages visitors send from the contact page.
 *
 * They are kept in the store's own database and mailed to the store at the same
 * time; this page is the record, and it is the only place a message survives a
 * mailbox cleanup.
 */
export default async function MessagesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-4">
      <PageHeader title="الرسائل" meta="كل رسالة وصلت من صفحة تواصل معنا، الأحدث الأول." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Messages />
      </Suspense>
    </div>
  );
}

async function Messages() {
  let rows;
  try {
    ({ rows } = await adminMessages());
  } catch (error) {
    if (error instanceof ApiError) return <ErrorNote>{error.message}</ErrorNote>;
    throw error;
  }

  if (rows.length === 0) {
    return <EmptyState>مفيش رسائل لسه.</EmptyState>;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>التاريخ</th>
            <th className={th}>المرسل</th>
            <th className={th}>الرسالة</th>
            <th className={th}> </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((message) => (
            <tr key={message.id} className={trHover}>
              <td className={`${td} whitespace-nowrap text-ink-soft`} data-label="التاريخ">{dateLabel(message.createdAt)}</td>
              <td className={td} data-label="المرسل">
                <p className="font-medium text-ink">{message.name}</p>
                <a href={`mailto:${message.email}`} className="text-xs text-brand-700 hover:underline" dir="ltr">
                  {message.email}
                </a>
                {message.phone ? (
                  <p className="text-xs text-muted" dir="ltr">
                    {message.phone}
                  </p>
                ) : null}
              </td>
              <td className={`${td} max-w-md whitespace-pre-wrap text-ink-soft`} data-label="الرسالة">{message.message}</td>
              <td className={td}>
                <form action={deleteMessage}>
                  <input type="hidden" name="id" value={message.id} />
                  <DeleteMessage />
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
