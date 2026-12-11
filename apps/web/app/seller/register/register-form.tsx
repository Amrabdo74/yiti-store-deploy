"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerSeller } from "./actions";
import { STEP_FIELDS, validateStep, type RegisterField, type RegisterState } from "./validation";

const initial: RegisterState = {};

type Option = { id: number; name: string };

type Values = Record<string, string>;

const EMPTY: Values = {
  firstname: "",
  lastname: "",
  email: "",
  telephone: "",
  password: "",
  confirm: "",
  storeName: "",
  storePhone: "",
  storeCountry: "",
  storeState: "0",
  storeCity: "",
  storeZipcode: "",
  storeAddress: "",
  bankDetails: "",
  storeTin: "",
  sellerPaypal: "",
  storeLogo: "",
  storeBanner: "",
  terms: "",
};

const STEPS = [
  { title: "بياناتك", icon: "user" },
  { title: "بيانات المتجر", icon: "store" },
  { title: "بيانات الدفع", icon: "card" },
] as const;

function StepIcon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      {name === "user" ? (
        <>
          <circle cx="12" cy="8" r="3.5" {...common} />
          <path d="M5 19c.9-3.4 3.7-5 7-5s6.1 1.6 7 5" {...common} />
        </>
      ) : name === "store" ? (
        <>
          <path d="M4 9h16v10a1 1 0 01-1 1H5a1 1 0 01-1-1V9z" {...common} />
          <path d="M3 9l1.6-4h14.8L21 9" {...common} />
          <path d="M9.5 20v-5h5v5" {...common} />
        </>
      ) : (
        <>
          <rect x="3" y="6" width="18" height="12" rx="2" {...common} />
          <path d="M3 10h18M7 15h3" {...common} />
        </>
      )}
    </svg>
  );
}

/**
 * One image field: pick a file, see it, and keep the path the API stored.
 *
 * The upload happens on selection so the shopper sees the picture before the
 * form is sent, and the hidden input carries the relative path the API returned,
 * which is what the shop row keeps.
 */
function ImageField({
  name,
  label,
  hint,
  aspect,
  value,
  onChange,
}: {
  name: string;
  label: string;
  hint: string;
  aspect: string;
  value: string;
  onChange: (path: string) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const pick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", name === "storeBanner" ? "banner" : "logo");
      const response = await fetch("/api/seller-upload", { method: "POST", body: form });
      const body = (await response.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!response.ok || !body.path) {
        setError(body.error ?? "تعذّر رفع الصورة. جرّب تاني.");
        onChange("");
      } else {
        onChange(body.path);
      }
    } catch {
      setError("تعذّر رفع الصورة. جرّب تاني.");
      onChange("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-ink-soft">{label}</span>
      <div className="flex items-start gap-3">
        <span
          className={`flex ${aspect} w-24 shrink-0 items-center justify-center overflow-hidden border border-line bg-canvas text-[10px] text-muted`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={label} className="h-full w-full object-cover" />
          ) : (
            "مفيش صورة"
          )}
        </span>
        <div className="min-w-0 flex-1">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-xs text-ink-soft hover:border-ink-soft">
            <input type="file" accept="image/gif,image/jpeg,image/png,image/webp" onChange={pick} className="hidden" />
            {busy ? "بيترفع…" : value ? "تغيير الصورة" : "اختار صورة"}
          </label>
          <p className="mt-1 truncate text-[11px] text-muted">{fileName ?? hint}</p>
          {error ? <p className="mt-1 text-xs text-accent-600">{error}</p> : null}
        </div>
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

/**
 * The seller application in the old store's three steps.
 *
 * Everything is held in one state object, so walking back and forth never loses
 * a value, and a step answers only for its own fields: its messages sit under
 * its inputs and its own list at the top. The account is created at the end of
 * the third step, never before, because the payment details are part of the
 * application.
 */
export function RegisterForm({ countries }: { countries: Option[] }) {
  const [state, action, pending] = useActionState(registerSeller, initial);
  const [step, setStep] = useState(1);
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<RegisterField, string>>>({});
  const [zones, setZones] = useState<Option[]>([]);
  const top = useRef<HTMLDivElement>(null);

  const country = Number(values.storeCountry) || 0;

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

  // A step's own answers come back from the server after the request, so the
  // form jumps to the step that owns them instead of showing them out of place.
  useEffect(() => {
    if (!state.errors) return;
    setErrors(state.errors);
    const owner = [1, 2, 3].find((index) => STEP_FIELDS[index].some((field) => state.errors?.[field]));
    if (owner && owner !== step) setStep(owner);
  }, [state.errors]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const next = () => {
    const found = validateStep(values, step);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep(step + 1);
  };

  const list = Object.entries(errors).filter(([, message]) => Boolean(message));

  const field = "block";
  const label = "mb-1.5 flex items-center gap-1 text-xs font-medium text-ink-soft";
  const selectClass =
    "w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm text-ink";

  const Star = () => <span className="text-accent-600">*</span>;

  const errorFor = (key: RegisterField) =>
    errors[key] ? (
      <span className="mt-1 block text-xs text-accent-600" role="alert">
        {errors[key]}
      </span>
    ) : null;

  return (
    <div ref={top} className="scroll-mt-24">
      <ol className="grid grid-cols-3 gap-2" aria-label="خطوات التسجيل">
        {STEPS.map((item, index) => {
          const number = index + 1;
          const done = number < step;
          const active = number === step;
          return (
            <li key={item.title} className="flex flex-col items-center gap-2 text-center">
              <span
                className={
                  active || done
                    ? "flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-white"
                    : "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-muted"
                }
                aria-current={active ? "step" : undefined}
              >
                <StepIcon name={item.icon} />
              </span>
              <span className={active ? "text-xs font-semibold text-brand-800" : "text-xs text-muted"}>
                {number}. {item.title}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-canvas">
        <div
          className="h-full rounded-full bg-brand-700 transition-all"
          style={{ width: `${(step / STEPS.length) * 100}%` }}
        />
      </div>

      <form action={action} className="mt-6 space-y-5" noValidate>
        {list.length > 0 ? (
          <div role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
            <p className="font-semibold">فيه {list.length} حقل محتاج تصحيح:</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {list.map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {state.form ? (
          <p role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
            {state.form}
          </p>
        ) : null}

        <div className={step === 1 ? "space-y-4" : "hidden"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>
                الاسم الأول <Star />
              </span>
              <Input name="firstname" value={values.firstname} onChange={set("firstname")} placeholder="مثال: أحمد" autoComplete="given-name" />
              {errorFor("firstname")}
            </label>
            <label className={field}>
              <span className={label}>
                اسم العائلة <Star />
              </span>
              <Input name="lastname" value={values.lastname} onChange={set("lastname")} placeholder="مثال: عبدو" autoComplete="family-name" />
              {errorFor("lastname")}
            </label>
          </div>
          <label className={field}>
            <span className={label}>
              البريد الإلكتروني <Star />
            </span>
            <Input name="email" type="email" dir="ltr" value={values.email} onChange={set("email")} placeholder="name@example.com" autoComplete="email" />
            {errorFor("email")}
          </label>
          <label className={field}>
            <span className={label}>
              رقم الهاتف <Star />
            </span>
            <Input name="telephone" type="tel" dir="ltr" value={values.telephone} onChange={set("telephone")} placeholder="+968 9xxx xxxx" autoComplete="tel" />
            {errorFor("telephone")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>
                كلمة السر <Star />
              </span>
              <Input name="password" type="password" dir="ltr" value={values.password} onChange={set("password")} placeholder="6 حروف على الأقل" autoComplete="new-password" />
              {errorFor("password")}
            </label>
            <label className={field}>
              <span className={label}>
                تأكيد كلمة السر <Star />
              </span>
              <Input name="confirm" type="password" dir="ltr" value={values.confirm} onChange={set("confirm")} placeholder="نفس كلمة السر" autoComplete="new-password" />
              {errorFor("confirm")}
            </label>
          </div>
        </div>

        <div className={step === 2 ? "space-y-4" : "hidden"}>
          <label className={field}>
            <span className={label}>
              اسم المتجر <Star />
            </span>
            <Input name="storeName" value={values.storeName} onChange={set("storeName")} placeholder="اسم المتجر اللي هيظهر للعملاء" />
            {errorFor("storeName")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>
                هاتف المتجر <Star />
              </span>
              <Input name="storePhone" type="tel" dir="ltr" value={values.storePhone} onChange={set("storePhone")} placeholder="+968 9xxx xxxx" />
              {errorFor("storePhone")}
            </label>
            <label className={field}>
              <span className={label}>
                الدولة <Star />
              </span>
              <select name="storeCountry" className={selectClass} value={values.storeCountry} onChange={set("storeCountry")}>
                <option value="">اختار الدولة</option>
                {countries.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
              {errorFor("storeCountry")}
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>المنطقة</span>
              <select name="storeState" className={selectClass} value={values.storeState} onChange={set("storeState")}>
                <option value="0">بدون تحديد</option>
                {zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </select>
              {errorFor("storeState")}
            </label>
            <label className={field}>
              <span className={label}>المدينة</span>
              <Input name="storeCity" value={values.storeCity} onChange={set("storeCity")} placeholder="مثال: مسقط" />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageField
              name="storeLogo"
              label="شعار المتجر"
              hint="PNG أو JPG أو GIF — بيظهر جنب اسم متجرك."
              aspect="aspect-square"
              value={values.storeLogo}
              onChange={(path) => setValues((current) => ({ ...current, storeLogo: path }))}
            />
            <ImageField
              name="storeBanner"
              label="بانر المتجر"
              hint="صورة عريضة تظهر في رأس صفحة متجرك."
              aspect="aspect-[3/1]"
              value={values.storeBanner}
              onChange={(path) => setValues((current) => ({ ...current, storeBanner: path }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>الرمز البريدي</span>
              <Input name="storeZipcode" dir="ltr" value={values.storeZipcode} onChange={set("storeZipcode")} placeholder="000" />
            </label>
            <label className={field}>
              <span className={label}>العنوان</span>
              <Input name="storeAddress" value={values.storeAddress} onChange={set("storeAddress")} placeholder="الشارع والحي" />
            </label>
          </div>
        </div>

        <div className={step === 3 ? "space-y-4" : "hidden"}>
          <label className={field}>
            <span className={label}>
              بيانات الحساب البنكي <Star />
            </span>
            <textarea
              name="bankDetails"
              rows={4}
              value={values.bankDetails}
              onChange={set("bankDetails")}
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm text-ink"
              placeholder="اسم البنك، اسم صاحب الحساب، رقم الحساب أو IBAN"
            />
            {errorFor("bankDetails")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={label}>الرقم الضريبي (اختياري)</span>
              <Input name="storeTin" dir="ltr" value={values.storeTin} onChange={set("storeTin")} placeholder="إن وجد" />
              {errorFor("storeTin")}
            </label>
            <label className={field}>
              <span className={label}>بريد PayPal (اختياري)</span>
              <Input name="sellerPaypal" dir="ltr" value={values.sellerPaypal} onChange={set("sellerPaypal")} placeholder="name@example.com" />
              {errorFor("sellerPaypal")}
            </label>
          </div>
          <p className="text-xs leading-6 text-muted">
            بيانات البنك بتوصل لفريق يتي عشان يحوّلوا مستحقاتك، وبتظهر في لوحة البائع في صفحة المدفوعات.
          </p>

          <label className="flex items-start gap-2 rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2.5 text-xs leading-6 text-ink-soft">
            <input
              type="checkbox"
              name="terms"
              checked={values.terms === "on"}
              onChange={(event) => {
                setValues((current) => ({ ...current, terms: event.target.checked ? "on" : "" }));
                setErrors((current) => ({ ...current, terms: undefined }));
              }}
              className="mt-1 h-4 w-4 accent-[var(--color-brand-700)]"
            />
            <span>
              أوافق على <a className="text-brand-700 hover:underline" href="/terms" target="_blank" rel="noreferrer">الشروط والأحكام</a> و
              <a className="text-brand-700 hover:underline" href="/privacy" target="_blank" rel="noreferrer">سياسة الخصوصية</a> بتاعت يتي.
            </span>
          </label>
          {errorFor("terms")}
        </div>

        <div className="flex flex-wrap items-center justify-start gap-3 border-t border-line pt-4">
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
              السابق
            </Button>
          ) : null}
          {step < 3 ? (
            <Button type="button" onClick={next}>
              التالي
            </Button>
          ) : (
            <Button type="submit" disabled={pending}>
              {pending ? "بيتم التسجيل…" : "إنشاء حساب البائع"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
