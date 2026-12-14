import { Body, Controller, Get, Headers, Post } from "@nestjs/common";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { subscribe } from "./newsletter";
import { saveMessage } from "./contact";
import { page404Image } from "./page404";

/** The two forms a visitor fills without an account. */
@Controller()
export class StoreFormsController {
  @Post("newsletter")
  async newsletter(@Body() body: unknown, @Headers("x-forwarded-for") forwarded?: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "الاشتراك متوقف في البيئة دي.");
    const email = String((body as { email?: unknown })?.email ?? "");
    const ip = String(forwarded ?? "").split(",")[0].trim();
    return subscribe(email, ip);
  }

  @Post("contact")
  async contact(@Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إرسال الرسائل متوقف في البيئة دي.");
    const raw = (body ?? {}) as Record<string, unknown>;
    await saveMessage({
      name: String(raw.name ?? ""),
      email: String(raw.email ?? ""),
      phone: String(raw.phone ?? ""),
      message: String(raw.message ?? ""),
    });
    return { ok: true };
  }
}

/** The few settings the storefront itself needs to read. */
@Controller("store")
export class StorePageController {
  /** The picture the old 404 page put beside its message. */
  @Get("page404-image")
  async page404() {
    return page404Image();
  }
}
