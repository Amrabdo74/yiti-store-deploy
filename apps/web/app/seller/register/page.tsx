import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registrationOptionsRequest } from "@/lib/api/vendor";
import { getVendorProfile } from "@/lib/vendor-session";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "تسجيل بائع" };

/** Reads the country list per request, like every other seller screen. */
export const instant = false;

export default async function SellerRegisterPage() {
  const profile = await getVendorProfile();
  if (profile) redirect("/seller");

  let countries: { id: number; name: string }[] = [];
  try {
    countries = (await registrationOptionsRequest()).countries;
  } catch {
    countries = [];
  }

  return (
    <div className="mx-auto w-full max-w-2xl py-6">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">تسجيل بائع</h1>
        <p className="mt-1 text-sm text-muted">
          نفس خطوات التسجيل في يتي: بياناتك، بيانات المتجر، وبيانات الدفع. المتجر بيتراجع من إدارة يتي قبل ما ينشر.
        </p>
        <div className="mt-6">
          <RegisterForm countries={countries} />
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted">
        عندك حساب بائع؟{" "}
        <Link href="/seller/login" className="text-brand-700 hover:underline">
          دخول البائع
        </Link>
      </p>
    </div>
  );
}
