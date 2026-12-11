import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVendorProfile } from "@/lib/vendor-session";
import { PageHeader, Notice, SectionTitle, StatusPill, tableHead, tableWrap, td, th } from "../admin/ui";

export const metadata: Metadata = { title: "متجري" };
/** Reads the seller's session and shop per request; nothing here is prerendered. */
export const instant = false;

/** Hotlinked from the old store's own image directory; nothing is copied. */
function imageUrl(path: string | null): string | null {
  if (!path) return null;
  const base = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/+$/, "");
  if (!base) return null;
  if (path.startsWith("http")) return path;
  return `${base}/${path.replace(/^\/+/, "")}`;
}

export default async function SellerDashboard() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const store = profile.store;

  return (
    <>
      <PageHeader
        title={store?.name || "متجري"}
        meta={`أهلاً ${profile.firstname} ${profile.lastname}`}
      />

      {store && !store.status ? (
        <div className="mb-4">
          <Notice>المتجر لسه مستني موافقة إدارة يتي. البيانات ظاهرة هنا، والنشر للعملاء بيبدأ بعد الموافقة.</Notice>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>حالة المتجر</SectionTitle>
          <p className="mt-2">
            <StatusPill tone={store?.status ? "ok" : "warn"}>{store?.status ? "منشور" : "قيد المراجعة"}</StatusPill>
          </p>
          <p className="mt-2 text-xs text-muted">
            {store ? `اتفتح في ${new Date(store.createdAt).toLocaleDateString("ar-EG")}` : "مفيش بيانات متجر"}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>نسبة العمولة</SectionTitle>
          <p className="mt-2 text-2xl font-semibold text-ink">
            {store?.commission === null || store?.commission === undefined ? "—" : `${store.commission}%`}
          </p>
          <p className="mt-2 text-xs text-muted">النسبة المسجلة على المتجر. عمولة كل منتج بتتحدد من إعداد البائع.</p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>حساب البائع</SectionTitle>
          <p className="mt-2 text-sm text-ink">{profile.email}</p>
          <p className="text-sm text-ink-soft" dir="ltr">{profile.telephone}</p>
        </div>
      </div>

      <div className="mt-6">
        <SectionTitle>بيانات المتجر</SectionTitle>
        <div className={`mt-2 ${tableWrap}`}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الحقل</th>
                <th className={th}>القيمة</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={td}>المدينة</td>
                <td className={td}>{store?.city || "—"}</td>
              </tr>
              <tr>
                <td className={td}>المنطقة</td>
                <td className={td}>{store?.state || store?.area || "—"}</td>
              </tr>
              <tr>
                <td className={td}>بيانات الحساب البنكي</td>
                <td className={td}>{store?.bankDetails || "—"}</td>
              </tr>
              <tr>
                <td className={td}>الرقم الضريبي</td>
                <td className={td} dir="ltr">{store?.tin || "—"}</td>
              </tr>
              <tr>
                <td className={td}>PayPal</td>
                <td className={td} dir="ltr">{store?.paypal || "—"}</td>
              </tr>
              <tr>
                <td className={td}>هاتف المتجر</td>
                <td className={td} dir="ltr">{store?.phone || "—"}</td>
              </tr>
              <tr>
                <td className={td}>بريد المتجر</td>
                <td className={td} dir="ltr">{store?.email || "—"}</td>
              </tr>
              <tr>
                <td className={td}>شعار المتجر</td>
                <td className={td}>
                  {imageUrl(store?.logo ?? null) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl(store?.logo ?? null)!} alt={`شعار ${store?.name ?? ""}`} className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-6 text-xs text-muted">
        الشاشة دي أول مرحلة من لوحة البائع: الدخول والبيانات. المنتجات والأوردرات والعمولات بتيجي في المراحل الجاية.
      </p>
    </>
  );
}
