import { Body, Controller, Get, Headers, Param, Post, UseGuards } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import { couponRows, createCoupon, deleteCoupon, updateCoupon, type CouponInput } from "./coupons";

/** The coupon list and its edits. Reading needs a signed-in admin; writing also needs writes on. */
@UseGuards(AdminPermissionGuard)
@Controller("admin/coupons")
export class CouponsController {
  private async guard(token: string | undefined, write: boolean): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!(await getAdminById(adminId))) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (write && !dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل الكوبونات متوقف في البيئة دي.");
  }

  private id(value: string): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw apiError(400, "invalid_id", "رقم غير صحيح.");
    return parsed;
  }

  @Get()
  async list(@Headers("authorization") authorization?: string) {
    await this.guard(tokenOf(authorization), false);
    return { rows: await couponRows() };
  }

  @Post()
  async create(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.guard(tokenOf(authorization), true);
    const id = await createCoupon(input(body));
    return { ok: true, id };
  }

  @Post(":id")
  async update(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.guard(tokenOf(authorization), true);
    await updateCoupon(this.id(id), input(body));
    return { ok: true };
  }

  @Post(":id/delete")
  async remove(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.guard(tokenOf(authorization), true);
    await deleteCoupon(this.id(id));
    return { ok: true };
  }
}

function tokenOf(authorization: string | undefined): string | undefined {
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
}

function input(body: unknown): CouponInput {
  const raw = (body ?? {}) as Record<string, unknown>;
  return {
    name: String(raw.name ?? ""),
    code: String(raw.code ?? ""),
    type: raw.type === "F" ? "F" : "P",
    discount: Number(raw.discount ?? 0),
    total: Number(raw.total ?? 0),
    shipping: raw.shipping === true,
    logged: raw.logged === true,
    status: raw.status === true,
    dateStart: raw.dateStart === null || raw.dateStart === undefined ? null : String(raw.dateStart),
    dateEnd: raw.dateEnd === null || raw.dateEnd === undefined ? null : String(raw.dateEnd),
    usesTotal: Number(raw.usesTotal ?? 0),
    usesCustomer: raw.usesCustomer === null || raw.usesCustomer === undefined ? "" : String(raw.usesCustomer),
  };
}
