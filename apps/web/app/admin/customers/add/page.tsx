import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  adminCountries,
  adminCreateCustomer,
  adminCustomerGroups,
  adminState,
  adminZones,
} from "@/lib/api/admin";
import { ErrorNote, PageHeader, SectionTitle, btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";
import { CountryZoneFields } from "./country-zone";

export const metadata: Metadata = { title: "أضف العميل" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

/**
 * إضافة, the old البائعون «+»: the core customer form the old store opens at customer/customer/add.
 *
 * General first, then the first address block, in the old order: customer group, first name, last name, email,
 * telephone, password and confirm, newsletter, status, safe from fraud — then the address with its own name,
 * company, two lines, city, postcode, country and zone, and a default box.
 *
 * The old form's other tabs (affiliate, history, transaction, reward, IP) are views of a customer that already
 * exists, so they are not on an add form here either. Nothing is mailed or notified.
 */
export default async function AdminCustomerAddPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { error } = await searchParams;
  const [groups, countries, zones] = await Promise.all([
    adminCustomerGroups().then((result) => result.rows),
    adminCountries().then((result) => result.rows.filter((country) => country.status)),
    adminZones().then((result) => result.rows),
  ]);

  async function create(formData: FormData) {
    "use server";
    const text = (name: string) => String(formData.get(name) ?? "").trim();
    const addressLine = text("address_1");
    let createdId = 0;
    try {
      const created = await adminCreateCustomer({
        customerGroupId: Number(formData.get("customerGroupId") ?? 0),
        firstname: text("firstname"),
        lastname: text("lastname"),
        email: text("email"),
        telephone: text("telephone"),
        password: String(formData.get("password") ?? ""),
        confirm: String(formData.get("confirm") ?? ""),
        newsletter: formData.get("newsletter") === "1",
        status: formData.get("status") === "1",
        safe: formData.get("safe") === "1",
        address: addressLine
          ? {
              firstname: text("address_firstname") || text("firstname"),
              lastname: text("address_lastname") || text("lastname"),
              company: text("company"),
              address_1: addressLine,
              address_2: text("address_2"),
              city: text("city"),
              postcode: text("postcode"),
              country_id: Number(formData.get("country_id") ?? 0),
              zone_id: Number(formData.get("zone_id") ?? 0),
              default: formData.get("default_address") === "1",
            }
          : null,
      });
      createdId = created.customerId;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
      const message = failure instanceof ApiError ? failure.message : "تعذّر إضافة العميل.";
      redirect(`/admin/customers/add?error=${encodeURIComponent(message)}`);
    }
    // Outside the try: redirect() throws, and a caught redirect turns a successful save into an error page.
    redirect(`/admin/customers/${createdId}?saved=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="أضف العميل"
        action={
          <Link href="/admin/sellers" className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form action={create} className="space-y-5">
        <section className="space-y-3 rounded-lg border border-line p-4">
          <SectionTitle>البيانات العامة</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1">
              <span className={fieldLabel}>مجموعة العملاء</span>
              <select name="customerGroupId" defaultValue={groups[0]?.id ?? 1} className={input}>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>الاسم الأول</span>
              <input name="firstname" required maxLength={32} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>اسم العائلة</span>
              <input name="lastname" required maxLength={32} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>البريد الالكتروني</span>
              <input name="email" type="email" required maxLength={96} className={input} dir="ltr" />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>رقم الهاتف أو الجوال</span>
              <input name="telephone" required minLength={3} maxLength={32} className={input} dir="ltr" />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>كلمة المرور</span>
              <input name="password" type="password" required minLength={4} maxLength={40} className={input} dir="ltr" autoComplete="new-password" />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>تأكيد كلمة المرور</span>
              <input name="confirm" type="password" required minLength={4} maxLength={40} className={input} dir="ltr" autoComplete="new-password" />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>النشرة البريدية</span>
              <select name="newsletter" defaultValue="0" className={input}>
                <option value="0">لا</option>
                <option value="1">نعم</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>الحالة</span>
              <select name="status" defaultValue="1" className={input}>
                <option value="1">تمكين</option>
                <option value="0">معاق</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>آمن من الاحتيال</span>
              <select name="safe" defaultValue="1" className={input}>
                <option value="1">نعم</option>
                <option value="0">لا</option>
              </select>
            </label>
          </div>
        </section>

        <section className="space-y-3 rounded-lg border border-line p-4">
          <SectionTitle>العنوان</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1">
              <span className={fieldLabel}>الاسم الأول</span>
              <input name="address_firstname" maxLength={32} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>اسم العائلة</span>
              <input name="address_lastname" maxLength={32} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>الشركة</span>
              <input name="company" maxLength={40} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>العنوان 1</span>
              <input name="address_1" maxLength={128} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>العنوان 2</span>
              <input name="address_2" maxLength={128} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>المدينة</span>
              <input name="city" maxLength={128} className={input} />
            </label>
            <label className="space-y-1">
              <span className={fieldLabel}>الرمز البريدي</span>
              <input name="postcode" maxLength={10} className={input} dir="ltr" />
            </label>
          </div>
          <CountryZoneFields
            countries={countries.map((country) => ({ id: country.id, name: country.name }))}
            zones={zones.map((zone) => ({ id: zone.id, name: zone.name, countryId: zone.countryId }))}
          />
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="default_address" value="1" className="size-4" defaultChecked />
            العنوان الافتراضي
          </label>
        </section>

        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            حفظ
          </button>
          <Link href="/admin/sellers" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
