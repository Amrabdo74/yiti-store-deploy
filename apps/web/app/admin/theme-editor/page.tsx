import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState } from "@/lib/api/admin";
import { PageHeader, SectionTitle, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { THEME_PAGES } from "./routes";

export const metadata: Metadata = { title: "محرر القوالب" };
export const instant = false;

/** محرر القوالب: the old screen's layout over the templates this store actually has. */
export default async function ThemeEditorPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-4">
      <PageHeader title="محرر القوالب" meta={`${THEME_PAGES.length} صفحة`} />

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>تحرير</SectionTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>اختيار المتجر</span>
            <select className={input} defaultValue="0">
              <option value="0">الافتراضي</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>اختيار القالب</span>
            <select className={input} defaultValue={THEME_PAGES[0]?.route ?? ""}>
              {THEME_PAGES.map((page) => (
                <option key={page.route} value={page.route}>{page.route}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>القالب</span>
            <textarea rows={8} readOnly className={`${input} font-mono text-xs`} dir="ltr"
              value={"// قوالب المتجر الجديد صفحات React داخل التطبيق، مش ملفات Twig.\n// التعديل بيتم في الكود وبينزل مع النشر، فالمحرر هنا للعرض بس."} />
          </label>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" disabled className="rounded-[var(--radius-card)] bg-brand-600 px-4 py-2 text-sm text-white opacity-60">حفظ</button>
            <button type="button" disabled className="rounded-[var(--radius-card)] border border-line px-4 py-2 text-sm text-ink-soft opacity-60">استعادة</button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          محرر القوالب في القديم كان بيحفظ ملفات .twig على السيرفر. هنا الصفحات جزء من التطبيق، فالتعديل بيتم في
          الكود وبيوصل مع النشر — عشان كده الحفظ مش مفعّل.
        </p>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>التعديلات السابقة على القالب</SectionTitle>
        <p className="mt-1 text-xs text-muted">مفيش تعديلات محفوظة من المتصفح، لأن مفيش محرر بيحفظ.</p>
        <div className={`${tableWrap} mt-3`}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>المتجر</th>
                <th className={th}>المسار</th>
                <th className={th}>القالب</th>
                <th className={th}>تاريخ البداية</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {THEME_PAGES.slice(0, 40).map((page) => (
                <tr key={page.route}>
                  <td className={`${td} text-ink-soft`}>الافتراضي</td>
                  <td className={`${td} font-mono text-xs text-ink`} dir="ltr">{page.route}</td>
                  <td className={`${td} font-mono text-[11px] text-muted`} dir="ltr">{page.file}</td>
                  <td className={`${td} text-xs text-muted`}>—</td>
                  <td className={td}><span className="text-xs text-muted">—</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
