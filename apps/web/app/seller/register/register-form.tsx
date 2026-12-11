"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerSeller } from "./actions";
import type { RegisterState } from "./validation";

const initial: RegisterState = {};

type Option = { id: number; name: string };

/**
 * The old registration in its three steps: personal details, shop details,
 * payment details. Each step is checked before it lets you through, and the
 * whole form is sent once at the end.
 */
export function RegisterForm({ countries }: { countries: Option[] }) {
  const [state, action, pending] = useActionState(registerSeller, initial);
  const [step, setStep] = useState(1);
  const [country, setCountry] = useState(0);
  const [zones, setZones] = useState<Option[]>([]);

  useEffect(() => {
    if (!country) {
      setZones([]);
      return;
    }
    let live = true;
    fetch(`/api/seller-zones?country=${country}`)
      .then((response) => (response.ok ? response.json() : { zones: [] }))
      .then((data: { zones?: Option[] }) => {
        if (live) setZones(data.zones ?? []);
      })
      .catch(() => {
        if (live) setZones([]);
      });
    return () => {
      live = false;
    };
  }, [country]);

  const field = "block";
  const label = "mb-1.5 block text-xs font-medium text-ink-soft";

  return (
    <form action={action} className="space-y-5" noValidate>
      <ol className="flex items-center gap-2 text-xs text-muted">
        {["بياناتك", "بيانات المتجر", "بيانات الدفع"].map((title, index) => (
          <li key={title} className={index + 1 === step ? "font-semibold text-brand-800" : ""}>
            {index + 1}. {title}
          </li>
        ))}
      </ol>

      <div className={step === 1 ? "space-y-4" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={field}>
            <span className={label}>الاسم الأول</span>
            <Input name="firstname" required autoComplete="given-name" />
          </label>
          <label className={field}>
            <span className={label}>اسم العائلة</span>
            <Input name="lastname" required autoComplete="family-name" />
          </label>
        </div>
        <label className={field}>
          <span className={label}>البريد الإلكتروني</span>
          <Input name="email" type="email" required autoComplete="email" dir="ltr" />
        </label>
        <label className={field}>
          <span className={label}>رقم الهاتف</span>
          <Input name="telephone" type="tel" required autoComplete="tel" dir="ltr" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={field}>
            <span className={label}>كلمة السر</span>
            <Input name="password" type="password" required autoComplete="new-password" dir="ltr" />
          </label>
          <label className={field}>
            <span className={label}>تأكيد كلمة السر</span>
            <Input name="confirm" type="password" required autoComplete="new-password" dir="ltr" />
          </label>
        </div>
      </div>

      <div className={step === 2 ? "space-y-4" : "hidden"}>
        <label className={field}>
          <span className={label}>اسم المتجر</span>
          <Input name="storeName" required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={field}>
            <span className={label}>هاتف المتجر</span>
            <Input name="storePhone" type="tel" dir="ltr" />
          </label>
          <label className={field}>
            <span className={label}>الدولة</span>
            <select
              name="storeCountry"
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm"
              value={country || ""}
              onChange={(event) => setCountry(Number(event.target.value))}
              required
            >
              <option value="">اختار الدولة</option>
              {countries.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={field}>
            <span className={label}>المنطقة</span>
            <select
              name="storeState"
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm"
              defaultValue=""
            >
              <option value="0">بدون تحديد</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            <span className={label}>المدينة</span>
            <Input name="storeCity" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={field}>
            <span className={label}>الرمز البريدي</span>
            <Input name="storeZipcode" dir="ltr" />
          </label>
          <label className={field}>
            <span className={label}>العنوان</span>
            <Input name="storeAddress" />
          </label>
        </div>
      </div>

      <div className={step === 3 ? "space-y-4" : "hidden"}>
        <label className={field}>
          <span className={label}>بيانات حساب البائع</span>
          <textarea
            name="bankDetails"
            rows={4}
            className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm"
            placeholder="اسم البنك، اسم صاحب الحساب، رقم الحساب أو IBAN"
          />
        </label>
        <p className="text-xs text-muted">
          بيانات البنك بتوصل لفريق يتي عشان يحوّلوا مستحقاتك، ونفسها اللي بتظهر في لوحة البائع.
        </p>
      </div>

      {state.form ? (
        <p role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
          {state.form}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        {step > 1 ? (
          <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
            السابق
          </Button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <Button type="button" onClick={() => setStep(step + 1)}>
            التالي
          </Button>
        ) : (
          <Button type="submit" disabled={pending}>
            {pending ? "بيتم التسجيل…" : "إنشاء حساب البائع"}
          </Button>
        )}
      </div>
    </form>
  );
}
