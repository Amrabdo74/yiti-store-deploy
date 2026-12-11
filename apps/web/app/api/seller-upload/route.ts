import { NextResponse } from "next/server";

/**
 * Passes a shop's logo or banner through to the API's upload endpoint.
 *
 * The browser cannot reach the API directly (its address is server-side only),
 * so the file arrives here as multipart and is forwarded unchanged. The API
 * writes it under the host's uploads folder and answers with the relative path
 * to store in the shop row.
 */
export async function POST(request: Request) {
  const base = process.env.API_URL;
  if (!base) {
    return NextResponse.json({ error: "خدمة المتجر مش متاحة دلوقتي." }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "الملف مش مقروء. جرّب تاني." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "اختار صورة الأول." }, { status: 400 });
  }

  const forwarded = new FormData();
  forwarded.append("file", file, file.name || "upload");
  forwarded.append("kind", String(form.get("kind") ?? "logo"));

  try {
    const response = await fetch(`${base.replace(/\/+$/, "")}/api/seller/register/upload`, {
      method: "POST",
      body: forwarded,
      cache: "no-store",
    });
    const body = (await response.json().catch(() => ({}))) as { path?: string; url?: string; message?: string };
    if (!response.ok || !body.path) {
      return NextResponse.json({ error: body.message ?? "تعذّر رفع الصورة. جرّب صورة تانية." }, { status: response.status });
    }
    return NextResponse.json({ path: body.path, url: body.url ?? null });
  } catch {
    return NextResponse.json({ error: "تعذّر رفع الصورة. جرّب تاني." }, { status: 502 });
  }
}
