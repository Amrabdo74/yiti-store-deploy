import { Body, Controller, Get, Headers, Param, Post, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { AdminPermissionGuard } from "./admin.guard";
import { apiError } from "../common/errors";
import { parseWith } from "../common/zod";
import { z } from "zod";
import { num } from "../common/query";
import { AdminService } from "./admin.service";
import {
  activityReport,
  couponReport,
  customersReport,
  groupedTotalsReport,
  marketingReport,
  productsReport,
  returnsReport,
  salesReport,
  rewardReport,
  searchReport,
  transactionReport,
} from "./reports";
import { readAdminToken } from "../auth/token";

/**
 * The admin API.
 *
 * Every read passes the admin token in the Authorization header, the same way
 * the storefront passes a customer token; the token is signed with AUTH_SECRET
 * and carries the admin role, so a customer token cannot open these routes.
 */
/** The date window the report routes share: the last 30 days when nothing is given. */
function rangeOf(from?: string, to?: string): { from: Date; to: Date } {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw apiError(400, "bad_range", "التاريخ مش مقروء.");
  }
  return { from: start, to: end };
}

const countrySchema = z.object({
  name: z.string().trim().min(1).max(128),
  isoCode2: z.string().trim().min(2).max(2),
  isoCode3: z.string().trim().min(3).max(3),
  addressFormat: z.string().max(5000).default(""),
  postcodeRequired: z.boolean().default(false),
  status: z.boolean().default(true),
});

const currencySchema = z.object({
  title: z.string().trim().min(1).max(32),
  code: z.string().trim().min(3).max(3),
  symbolLeft: z.string().max(12).default(""),
  symbolRight: z.string().max(12).default(""),
  decimalPlace: z.string().trim().length(1).default("2"),
  value: z.coerce.number().min(0),
  status: z.boolean().default(true),
});

const zoneSchema = z.object({
  name: z.string().trim().min(1).max(128),
  code: z.string().trim().max(32).default(""),
  countryId: z.coerce.number().int().positive(),
  status: z.boolean().default(true),
});

const geoZoneSchema = z.object({
  name: z.string().trim().min(1).max(32),
  description: z.string().trim().max(255).default(""),
  members: z
    .array(z.object({ countryId: z.coerce.number().int().positive(), zoneId: z.coerce.number().int().min(0) }))
    .max(2000)
    .default([]),
});

const languageSchema = z.object({
  name: z.string().trim().min(1).max(32),
  code: z.string().trim().min(2).max(5),
  locale: z.string().trim().max(255).default(""),
  image: z.string().trim().max(64).default(""),
  directory: z.string().trim().max(32).default(""),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  status: z.boolean().default(true),
});

const locationSchema = z.object({
  name: z.string().trim().min(1).max(32),
  address: z.string().max(5000).default(""),
  geocode: z.string().trim().max(32).default(""),
  telephone: z.string().trim().max(32).default(""),
  fax: z.string().trim().max(32).default(""),
  image: z.string().trim().max(255).default(""),
  open: z.string().max(5000).default(""),
  comment: z.string().max(5000).default(""),
});

const voucherThemeSchema = z.object({
  name: z.string().trim().min(1).max(32),
  image: z.string().trim().max(255).default(""),
});

const marketingSchema = z.object({
  name: z.string().trim().min(1).max(32),
  description: z.string().max(5000).default(""),
  code: z.string().trim().max(64).default(""),
});

const customFieldSchema = z.object({
  name: z.string().trim().min(1).max(128),
  location: z.string().trim().min(1).max(10),
  type: z.string().trim().min(1).max(32),
  validation: z.string().trim().max(255).default(""),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  status: z.boolean().default(true),
  values: z.array(z.string().trim().min(1).max(128)).max(200).default([]),
  requiredFor: z
    .array(z.object({ customerGroupId: z.coerce.number().int().positive(), required: z.boolean() }))
    .max(50)
    .default([]),
});

@UseGuards(AdminPermissionGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  private token(header: string | undefined): string | undefined {
    const value = header ?? "";
    return value.startsWith("Bearer ") ? value.slice("Bearer ".length).trim() : undefined;
  }

  @Get("state")
  state(@Headers("authorization") authorization?: string) {
    return this.admin.state(this.token(authorization));
  }

  @Post("setup")
  setup(@Body() body: unknown) {
    return this.admin.setup(body);
  }

  @Post("login")
  login(@Body() body: unknown) {
    return this.admin.login(body);
  }

  /** Whether the store can send mail at all, without revealing how it is set up. */
  @Get("mail/state")
  async mailState(@Headers("authorization") authorization?: string) {
    const settings = await this.admin.mailSettings(this.token(authorization));
    return { engine: settings.engine, configured: settings.configured, fromSet: settings.from !== "" };
  }

  /** The store's mail setup, ready to edit. The password is never part of it. */
  @Get("mail/settings")
  mailSettings(@Headers("authorization") authorization?: string) {
    return this.admin.mailSettings(this.token(authorization));
  }

  @Post("mail/settings")
  saveMailSettings(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.saveMailSettings(this.token(authorization), body);
  }

  /** One test message, so the store's own settings can be tried once. */
  @Post("mail/test")
  mailTest(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.testMail(this.token(authorization), body);
  }

  /** Sales over a period, the products people look at and buy, and the best customers. */
  @Get("reports/sales")
  async sales(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("unconfirmed") unconfirmed?: string,
  ) {
    await this.admin.state(this.token(authorization));
    const end = to ? new Date(to) : new Date();
    const start = from ? new Date(from) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw apiError(400, "bad_range", "التاريخ مش مقروء.");
    }
    return salesReport({ from: start, to: end }, unconfirmed === "1");
  }

  @Get("reports/totals")
  async totalsReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("kind") kind?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("unconfirmed") unconfirmed?: string,
  ) {
    await this.admin.state(this.token(authorization));
    const which = kind === "shipping" ? "shipping" : "tax";
    const end = to ? new Date(to) : new Date();
    const start = from ? new Date(from) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw apiError(400, "bad_range", "التاريخ مش مقروء.");
    }
    return groupedTotalsReport(which, { from: start, to: end }, unconfirmed === "1");
  }

  @Get("reports/returns")
  async returnsReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    const end = to ? new Date(to) : new Date();
    const start = from ? new Date(from) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw apiError(400, "bad_range", "التاريخ مش مقروء.");
    }
    return returnsReport({ from: start, to: end });
  }

  @Get("reports/coupon")
  async couponReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return couponReport(rangeOf(from, to));
  }

  @Get("reports/search")
  async searchReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return searchReport(rangeOf(from, to));
  }

  @Get("reports/marketing")
  async marketingReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return marketingReport(rangeOf(from, to));
  }

  @Get("reports/reward")
  async rewardReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return rewardReport(rangeOf(from, to));
  }

  @Get("reports/transactions")
  async transactionReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return transactionReport(rangeOf(from, to));
  }

  @Get("reports/activity")
  async activityReport(
    @Headers("authorization") authorization: string | undefined,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return activityReport(rangeOf(from, to));
  }

  @Get("reports/products")
  async productReport(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    return productsReport();
  }

  @Get("reports/customers")
  async customerReport(
    @Headers("authorization") authorization?: string,
    @Query("unconfirmed") unconfirmed?: string,
  ) {
    await this.admin.state(this.token(authorization));
    return customersReport(unconfirmed === "1");
  }

  @Get("user-groups")
  userGroups(@Headers("authorization") authorization: string | undefined) {
    return this.admin.userGroups(this.token(authorization));
  }

  @Get("user-groups/:id")
  userGroup(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    return this.admin.userGroup(this.token(authorization), groupId);
  }

  @Post("user-groups/:id")
  saveUserGroup(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    return this.admin.saveUserGroup(this.token(authorization), groupId, body);
  }

  @Get("dashboard")
  dashboard(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.dashboard(this.token(authorization), query.range);
  }

  @Get("orders")
  orders(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.orders(this.token(authorization), {
      q: query.q,
      page: query.page,
      status: query.status,
      payment: query.payment,
      from: query.from,
      to: query.to,
      modifiedFrom: query.modifiedFrom,
      modifiedTo: query.modifiedTo,
      total: query.total,
    });
  }

  @Get("orders/:id")
  order(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const orderId = num(id);
    if (orderId === undefined) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.admin.order(this.token(authorization), orderId);
  }

  @Post("orders/:id/edit")
  editOrder(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const orderId = num(id);
    if (orderId === undefined) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.admin.editOrder(this.token(authorization), orderId, body);
  }

  @Post("orders/:id/delete")
  deleteOrder(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const orderId = num(id);
    if (orderId === undefined) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.admin.deleteOrder(this.token(authorization), orderId);
  }

  @Get("vendors")
  vendors(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.vendors(this.token(authorization), {
      q: query.q,
      published: query.published,
      page: query.page,
    });
  }

  @Get("plans")
  plans(@Headers("authorization") authorization: string | undefined, @Query() query: Record<string, string>) {
    return this.admin.plans(this.token(authorization), { languageId: query.languageId });
  }

  @Post("commissions/invoice")
  generateCommissionInvoices(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { ids?: number[] },
  ) {
    return this.admin.generateCommissionInvoices(this.token(authorization), (body?.ids ?? []).map(Number));
  }

  @Get("migrations")
  migrations(@Headers("authorization") authorization: string | undefined) {
    return this.admin.migrations(this.token(authorization));
  }

  @Get("backup/tables")
  backupTables(@Headers("authorization") authorization: string | undefined) {
    return this.admin.backupTables(this.token(authorization));
  }

  @Get("backup/download")
  async backupDownload(
    @Headers("authorization") authorization: string | undefined,
    @Query("tables") tables: string,
    @Res() response: Response,
  ) {
    const plan = await this.admin.backupDownload(this.token(authorization), String(tables ?? ""));
    response.setHeader("content-type", "application/sql; charset=utf-8");
    response.setHeader("content-disposition", `attachment; filename="${plan.filename}"`);
    try {
      for await (const chunk of plan.stream) {
        if (!response.write(chunk)) {
          await new Promise<void>((resolve) => response.once("drain", () => resolve()));
        }
      }
      response.end();
    } catch (failure) {
      // The download is aborted, not finished: a file that stops early must not look complete.
      response.destroy(failure instanceof Error ? failure : new Error(String(failure)));
    }
  }

  @Get("waclient-settings")
  waclientSettings(@Headers("authorization") authorization: string | undefined) {
    return this.admin.waclientSettings(this.token(authorization));
  }

  @Post("waclient-settings")
  saveWaclientSettings(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { status?: boolean; token?: string; instance?: string; countryCode?: string; delay?: string; delayMessages?: string },
  ) {
    return this.admin.saveWaclientSettings(this.token(authorization), body);
  }

  @Post("bulk/export")
  bulkExport(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { sellerId?: number; languageId?: number },
  ) {
    return this.admin.bulkExport(this.token(authorization), body);
  }

  @Post("bulk/import")
  bulkImport(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { sellerId?: number; languageId?: number; csv?: string },
  ) {
    return this.admin.bulkImport(this.token(authorization), body);
  }

  @Get("statistics")
  statistics(@Headers("authorization") authorization: string | undefined) {
    return this.admin.statistics(this.token(authorization));
  }

  @Get("online")
  online(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.online(this.token(authorization), { ip: query.ip, customer: query.customer });
  }

  @Get("vendor-zones")
  vendorZones(@Headers("authorization") authorization: string | undefined) {
    return this.admin.vendorZones(this.token(authorization));
  }

  @Get("vendor-emails")
  vendorEmails(@Headers("authorization") authorization: string | undefined) {
    return this.admin.vendorEmails(this.token(authorization));
  }

  @Get("vendor-custom-fields")
  vendorCustomFields(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.vendorCustomFields(this.token(authorization), { languageId: query.languageId });
  }

  @Post("vendor-custom-fields")
  addVendorCustomField(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { customFieldId?: number; location?: string },
  ) {
    return this.admin.addVendorCustomField(this.token(authorization), body ?? {});
  }

  @Post("vendor-custom-fields/delete")
  deleteVendorCustomField(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number },
  ) {
    return this.admin.deleteVendorCustomField(this.token(authorization), Number(body?.id ?? 0));
  }

  @Get("seller-contacts")
  sellerContacts(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.sellerContacts(this.token(authorization), {
      customer: query.customer,
      seller: query.seller,
      email: query.email,
      dateAdded: query.dateAdded,
    });
  }

  @Post("seller-contacts/delete")
  deleteSellerContact(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number },
  ) {
    return this.admin.deleteSellerContact(this.token(authorization), Number(body?.id ?? 0));
  }

  @Get("seller-areas")
  sellerAreas(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.sellerAreas(this.token(authorization), { languageId: query.languageId });
  }

  @Post("seller-areas")
  saveSellerArea(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number; name?: string; sortOrder?: number; status?: boolean; languageId?: number },
  ) {
    return this.admin.saveSellerArea(this.token(authorization), body ?? {});
  }

  @Post("seller-areas/delete")
  deleteSellerArea(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number },
  ) {
    return this.admin.deleteSellerArea(this.token(authorization), Number(body?.id ?? 0));
  }

  @Get("pending-plan-invoices")
  pendingPlanInvoices(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.pendingPlanInvoices(this.token(authorization), { languageId: query.languageId });
  }

  @Get("plan-invoice-statuses")
  planInvoiceStatuses(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.planInvoiceStatuses(this.token(authorization), { languageId: query.languageId });
  }

  @Post("plan-invoice-statuses")
  savePlanInvoiceStatus(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number; name?: string; languageId?: number; names?: { languageId: number; name: string }[] },
  ) {
    return this.admin.savePlanInvoiceStatus(this.token(authorization), body ?? {});
  }

  @Post("plan-invoice-statuses/delete")
  deletePlanInvoiceStatus(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { id?: number },
  ) {
    return this.admin.deletePlanInvoiceStatus(this.token(authorization), Number(body?.id ?? 0));
  }

  @Get("category-commissions")
  categoryCommissions(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.categoryCommissions(this.token(authorization), { languageId: query.languageId });
  }

  @Post("category-commissions")
  saveCategoryCommission(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { categoryId?: number; percent?: number; fixed?: number; sellerGroup?: number },
  ) {
    return this.admin.saveCategoryCommission(this.token(authorization), body ?? {});
  }

  @Get("commission-invoices")
  commissionInvoices(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.commissionInvoices(this.token(authorization), {
      storeId: query.storeId,
      from: query.from,
      to: query.to,
    });
  }

  @Get("commission-invoices/:id")
  commissionInvoiceDetail(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
  ) {
    return this.admin.commissionInvoiceDetail(this.token(authorization), Number(id));
  }

  @Get("commissions")
  commissions(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.commissions(this.token(authorization), {
      storeId: query.storeId,
      from: query.from,
      to: query.to,
      languageId: query.languageId,
    });
  }

  @Get("sellers")
  sellers(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.sellers(this.token(authorization), {
      q: query.q,
      status: query.status,
      subscribed: query.subscribed,
      page: query.page,
    });
  }

  @Post("vendors/status")
  setVendorsStatus(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { ids?: number[]; status?: boolean },
  ) {
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    return this.admin.setVendorsStatus(this.token(authorization), ids, body?.status === true);
  }

  @Get("vendors/:id")
  vendor(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const storeId = num(id);
    if (storeId === undefined) throw apiError(404, "not_found", "المتجر مش موجود.");
    return this.admin.vendor(this.token(authorization), storeId);
  }

  @Post("vendors/:id/commission-invoices")
  commissionInvoice(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: { from?: string; to?: string },
  ) {
    const storeId = num(id);
    if (storeId === undefined) throw apiError(404, "not_found", "المتجر مش موجود.");
    return this.admin.generateCommissionInvoice(this.token(authorization), storeId, body ?? {});
  }

  @Get("statuses")
  statuses(@Headers("authorization") authorization?: string) {
    return this.admin.statuses(this.token(authorization));
  }

  @Post("orders/:id/status")
  changeStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const orderId = num(id);
    if (orderId === undefined) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.admin.changeStatus(this.token(authorization), orderId, body);
  }

  @Post("products")
  createProduct(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.createProduct(this.token(authorization), body);
  }

  @Post("products/delete")
  deleteProducts(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.deleteProducts(this.token(authorization), body);
  }

  @Post("products/:id")
  editProduct(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");
    return this.admin.editProduct(this.token(authorization), productId, body);
  }

  @Get("products/:id")
  product(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const productId = num(id);
    if (productId === undefined) throw apiError(404, "not_found", "المنتج مش موجود.");
    return this.admin.product(this.token(authorization), productId);
  }

  @Get("reviews")
  reviews(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.reviews(this.token(authorization), query.pending === "1");
  }

  @Get("reviews/:id")
  review(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const reviewId = num(id);
    if (reviewId === undefined) throw apiError(404, "not_found", "التقييم مش موجود.");
    return this.admin.review(this.token(authorization), reviewId);
  }

  @Post("reviews/:id/update")
  updateReview(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const reviewId = num(id);
    if (reviewId === undefined) throw apiError(404, "not_found", "التقييم مش موجود.");
    return this.admin.updateReview(this.token(authorization), reviewId, body);
  }

  @Post("reviews/:id/approve")
  approveReview(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const reviewId = num(id);
    if (reviewId === undefined) throw apiError(404, "not_found", "التقييم مش موجود.");
    return this.admin.approveReview(this.token(authorization), reviewId, true);
  }

  @Post("reviews/:id/delete")
  deleteReview(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const reviewId = num(id);
    if (reviewId === undefined) throw apiError(404, "not_found", "التقييم مش موجود.");
    return this.admin.deleteReview(this.token(authorization), reviewId);
  }

  @Get("returns")
  returns(@Headers("authorization") authorization?: string) {
    return this.admin.returns(this.token(authorization));
  }

  @Get("return-statuses")
  returnStatuses(@Headers("authorization") authorization?: string) {
    return this.admin.returnStatuses(this.token(authorization));
  }

  @Post("returns/:id/status")
  changeReturnStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const returnId = num(id);
    if (returnId === undefined) throw apiError(404, "not_found", "طلب الإرجاع مش موجود.");
    return this.admin.changeReturnStatus(this.token(authorization), returnId, body);
  }

  @Get("categories")
  categories(@Headers("authorization") authorization?: string) {
    return this.admin.categories(this.token(authorization));
  }

  /** Banners and their slides, and the SEO keywords that name a page. */
  @Get("banners")
  async banners(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listBanners } = await import("../queries/banners");
    return { rows: await listBanners() };
  }

  @Post("banners")
  async createBanner(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createBanner } = await import("../queries/banners");
    return { id: await createBanner(input.name) };
  }

  @Post("banners/:id")
  async updateBanner(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const bannerId = num(id);
    if (bannerId === undefined) throw apiError(404, "not_found", "البنر مش موجود.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        status: z.boolean().optional(),
      }),
      body,
    );
    const { updateBanner } = await import("../queries/banners");
    await updateBanner(bannerId, input);
    return { ok: true };
  }

  @Post("banners/:id/delete")
  async deleteBanner(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const bannerId = num(id);
    if (bannerId === undefined) throw apiError(404, "not_found", "البنر مش موجود.");
    const { deleteBanner } = await import("../queries/banners");
    await deleteBanner(bannerId);
    return { ok: true };
  }

  @Post("banners/:id/images")
  async createBannerImage(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const bannerId = num(id);
    if (bannerId === undefined) throw apiError(404, "not_found", "البنر مش موجود.");
    const input = parseWith(
      z.object({
        title: z.string().trim().max(64).optional(),
        link: z.string().trim().max(255).optional(),
        image: z.string().trim().max(255),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createBannerImage } = await import("../queries/banners");
    const imageId = await createBannerImage(bannerId, {
      title: input.title ?? "",
      link: input.link ?? "",
      image: input.image,
      sortOrder: input.sortOrder ?? 0,
    });
    return { id: imageId };
  }

  @Post("banner-images/:id")
  async updateBannerImage(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const imageId = num(id);
    if (imageId === undefined) throw apiError(404, "not_found", "الصورة مش موجودة.");
    const input = parseWith(
      z.object({
        title: z.string().trim().max(64).optional(),
        link: z.string().trim().max(255).optional(),
        image: z.string().trim().max(255).optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateBannerImage } = await import("../queries/banners");
    await updateBannerImage(imageId, input);
    return { ok: true };
  }

  @Post("banner-images/:id/delete")
  async deleteBannerImage(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const imageId = num(id);
    if (imageId === undefined) throw apiError(404, "not_found", "الصورة مش موجودة.");
    const { deleteBannerImage } = await import("../queries/banners");
    await deleteBannerImage(imageId);
    return { ok: true };
  }

  /** The SEO keywords that map a readable path to a store page. */
  @Get("seo-urls")
  async seoUrls(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listSeoUrls } = await import("../queries/banners");
    return { rows: await listSeoUrls() };
  }

  @Post("seo-urls")
  async createSeoUrl(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        keyword: z.string().trim().min(1).max(255),
        query: z.string().trim().min(1).max(255),
        languageId: z.number().int().positive(),
      }),
      body,
    );
    const { createSeoUrl } = await import("../queries/banners");
    try {
      return { id: await createSeoUrl(input) };
    } catch {
      throw apiError(409, "keyword_taken", "الكلمة دي مستخدمة بالفعل في نفس اللغة.");
    }
  }

  @Post("seo-urls/:id")
  async updateSeoUrl(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const seoId = num(id);
    if (seoId === undefined) throw apiError(404, "not_found", "الرابط مش موجود.");
    const input = parseWith(
      z.object({
        keyword: z.string().trim().min(1).max(255).optional(),
        query: z.string().trim().min(1).max(255).optional(),
      }),
      body,
    );
    const { updateSeoUrl } = await import("../queries/banners");
    await updateSeoUrl(seoId, input);
    return { ok: true };
  }

  @Post("seo-urls/:id/delete")
  async deleteSeoUrl(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const seoId = num(id);
    if (seoId === undefined) throw apiError(404, "not_found", "الرابط مش موجود.");
    const { deleteSeoUrl } = await import("../queries/banners");
    await deleteSeoUrl(seoId);
    return { ok: true };
  }

  /** The layouts a page is built from, with the pages each one covers. */
  @Get("layouts")
  async layouts(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listLayouts } = await import("../queries/layouts");
    return listLayouts();
  }

  @Post("layouts")
  async createLayout(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createLayout } = await import("../queries/layouts");
    return { id: await createLayout(input.name) };
  }

  @Post("layouts/:id")
  async renameLayout(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const layoutId = num(id);
    if (layoutId === undefined) throw apiError(404, "not_found", "الليّاوت مش موجود.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { renameLayout } = await import("../queries/layouts");
    await renameLayout(layoutId, input.name);
    return { ok: true };
  }

  @Post("layouts/:id/delete")
  async deleteLayout(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const layoutId = num(id);
    if (layoutId === undefined) throw apiError(404, "not_found", "الليّاوت مش موجود.");
    const { deleteLayout } = await import("../queries/layouts");
    await deleteLayout(layoutId);
    return { ok: true };
  }

  @Post("layouts/:id/routes")
  async addLayoutRoute(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const layoutId = num(id);
    if (layoutId === undefined) throw apiError(404, "not_found", "الليّاوت مش موجود.");
    const input = parseWith(
      z.object({ route: z.string().trim().max(64), storeId: z.number().int().positive().optional() }),
      body,
    );
    const { addLayoutRoute } = await import("../queries/layouts");
    return { id: await addLayoutRoute(layoutId, input.route, input.storeId ?? 0) };
  }

  @Post("layout-routes/:id/delete")
  async deleteLayoutRoute(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const routeId = num(id);
    if (routeId === undefined) throw apiError(404, "not_found", "الصفحة مش موجودة على الليّاوت.");
    const { deleteLayoutRoute } = await import("../queries/layouts");
    await deleteLayoutRoute(routeId);
    return { ok: true };
  }

  /** Which customer group may use which payment or shipping method. */
  @Get("group-permissions")
  async groupPermissions(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listGroupPermissions } = await import("../queries/group-permissions");
    return listGroupPermissions();
  }

  @Post("group-permissions")
  async setGroupPermission(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        code: z.string().trim().min(1).max(64),
        groupIds: z.array(z.number().int().positive()).max(50),
      }),
      body,
    );
    const { setGroupPermission } = await import("../queries/group-permissions");
    await setGroupPermission(input.code, input.groupIds);
    return { ok: true };
  }

  /** The gift vouchers the store issued, and switching one off. */
  @Get("vouchers")
  async vouchers(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listVouchers } = await import("../queries/vouchers");
    return listVouchers();
  }

  @Post("vouchers")
  async createVoucher(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        fromName: z.string().trim().min(1).max(64),
        fromEmail: z.string().trim().min(3).max(96),
        toName: z.string().trim().min(1).max(64),
        toEmail: z.string().trim().min(3).max(96),
        amount: z.number().positive().max(1000000),
        themeId: z.number().int().positive(),
        message: z.string().max(1000).optional(),
      }),
      body,
    );
    const { createVoucher } = await import("../queries/vouchers");
    return createVoucher({ ...input, message: input.message ?? "" });
  }

  @Post("vouchers/:id")
  async setVoucherStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const voucherId = num(id);
    if (voucherId === undefined) throw apiError(404, "not_found", "الكارت مش موجود.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setVoucherStatus } = await import("../queries/vouchers");
    await setVoucherStatus(voucherId, input.status);
    return { ok: true };
  }

  @Post("vouchers/:id/delete")
  async deleteVoucher(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const voucherId = num(id);
    if (voucherId === undefined) throw apiError(404, "not_found", "الكارت مش موجود.");
    const { deleteVoucher } = await import("../queries/vouchers");
    await deleteVoucher(voucherId);
    return { ok: true };
  }

  /** The API users the store lets in, with the addresses allowed to use them. */
  @Get("api-users")
  async apiUsers(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listApiUsers } = await import("../queries/api-users");
    return listApiUsers();
  }

  @Post("api-users")
  async createApiUser(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({ username: z.string().trim().min(1).max(64), ip: z.string().trim().max(40).optional() }),
      body,
    );
    const { createApiUser } = await import("../queries/api-users");
    return createApiUser(input.username, input.ip ?? "");
  }

  @Post("api-users/:id")
  async setApiUserStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const apiId = num(id);
    if (apiId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setApiUserStatus } = await import("../queries/api-users");
    await setApiUserStatus(apiId, input.status);
    return { ok: true };
  }

  @Post("api-users/:id/key")
  async regenerateApiKey(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const apiId = num(id);
    if (apiId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    const { regenerateApiKey } = await import("../queries/api-users");
    return regenerateApiKey(apiId);
  }

  @Post("api-users/:id/ips")
  async addApiIp(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const apiId = num(id);
    if (apiId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    const input = parseWith(z.object({ ip: z.string().trim().min(1).max(40) }), body);
    const { addApiIp } = await import("../queries/api-users");
    return { id: await addApiIp(apiId, input.ip) };
  }

  @Post("api-ips/:id/delete")
  async deleteApiIp(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const ipId = num(id);
    if (ipId === undefined) throw apiError(404, "not_found", "العنوان مش موجود.");
    const { deleteApiIp } = await import("../queries/api-users");
    await deleteApiIp(ipId);
    return { ok: true };
  }

  @Post("api-users/:id/delete")
  async deleteApiUser(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const apiId = num(id);
    if (apiId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    const { deleteApiUser } = await import("../queries/api-users");
    await deleteApiUser(apiId);
    return { ok: true };
  }

  /** The newsletter list, and removing an address from it. */
  @Get("newsletter")
  async newsletter(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listSubscribers } = await import("../queries/newsletter");
    return { rows: await listSubscribers() };
  }

  @Post("newsletter/:id/delete")
  async deleteSubscriber(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const subscriberId = num(id);
    if (subscriberId === undefined) throw apiError(404, "not_found", "المشترك مش موجود.");
    const { deleteSubscriber } = await import("../queries/newsletter");
    await deleteSubscriber(subscriberId);
    return { ok: true };
  }

  /** Customers waiting for approval, and clearing them. */
  @Get("approvals")
  async approvals(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listApprovals } = await import("../queries/approvals");
    return { rows: await listApprovals() };
  }

  @Post("approvals/:customerId")
  async decideApproval(
    @Headers("authorization") authorization: string | undefined,
    @Param("customerId") customerIdParam: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const customerId = num(customerIdParam);
    if (customerId === undefined) throw apiError(404, "not_found", "العميل مش موجود.");
    const input = parseWith(z.object({ approve: z.boolean() }), body);
    const { approveCustomer, refuseCustomer } = await import("../queries/approvals");
    if (input.approve) await approveCustomer(customerId);
    else await refuseCustomer(customerId);
    return { ok: true };
  }

  /** Stock statuses and the units lengths and weights are measured in. */
  @Get("stock-units")
  async stockUnits(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listLengthClasses, listStockStatuses, listWeightClasses } = await import("../queries/stock-units");
    const [statuses, lengths, weights] = await Promise.all([
      listStockStatuses(),
      listLengthClasses(),
      listWeightClasses(),
    ]);
    return { statuses, lengths, weights };
  }

  @Post("stock-statuses")
  async createStockStatus(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { createStockStatus } = await import("../queries/stock-units");
    return { id: await createStockStatus(input.name) };
  }

  @Post("stock-statuses/:id")
  async renameStockStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const statusId = num(id);
    if (statusId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { renameStockStatus } = await import("../queries/stock-units");
    await renameStockStatus(statusId, input.name);
    return { ok: true };
  }

  @Post("stock-statuses/:id/delete")
  async deleteStockStatus(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const statusId = num(id);
    if (statusId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const { deleteStockStatus } = await import("../queries/stock-units");
    try {
      await deleteStockStatus(statusId);
    } catch {
      throw apiError(409, "status_in_use", "فيه منتجات على الحالة دي، انقلها الأول.");
    }
    return { ok: true };
  }

  @Post("unit-classes")
  async createUnitClass(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        kind: z.enum(["length", "weight"]),
        title: z.string().trim().min(1).max(32),
        unit: z.string().trim().min(1).max(4),
        value: z.number().min(0).max(1000000),
      }),
      body,
    );
    const { createLengthClass, createWeightClass } = await import("../queries/stock-units");
    const id =
      input.kind === "length"
        ? await createLengthClass(input)
        : await createWeightClass(input);
    return { id };
  }

  @Post("unit-classes/:kind/:id")
  async updateUnitClass(
    @Headers("authorization") authorization: string | undefined,
    @Param("kind") kindParam: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const kind = kindParam === "weight" ? "weight" : "length";
    const unitId = num(id);
    if (unitId === undefined) throw apiError(404, "not_found", "الوحدة مش موجودة.");
    const input = parseWith(
      z.object({
        title: z.string().trim().min(1).max(32).optional(),
        unit: z.string().trim().min(1).max(4).optional(),
        value: z.number().min(0).max(1000000).optional(),
      }),
      body,
    );
    const { updateUnitClass } = await import("../queries/stock-units");
    await updateUnitClass(kind, unitId, input);
    return { ok: true };
  }

  @Post("unit-classes/:kind/:id/delete")
  async deleteUnitClass(
    @Headers("authorization") authorization: string | undefined,
    @Param("kind") kindParam: string,
    @Param("id") id: string,
  ) {
    await this.admin.state(this.token(authorization));
    const kind = kindParam === "weight" ? "weight" : "length";
    const unitId = num(id);
    if (unitId === undefined) throw apiError(404, "not_found", "الوحدة مش موجودة.");
    const { deleteUnitClass } = await import("../queries/stock-units");
    try {
      await deleteUnitClass(kind, unitId);
    } catch {
      throw apiError(409, "unit_in_use", "الوحدة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  /** Languages, currencies and countries, as the storefront offers them. */
  @Get("store-settings")
  async storeSettings(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listCountries, listCurrencies, listLanguages } = await import("../queries/store-settings");
    const [languages, currencies, countries] = await Promise.all([
      listLanguages(),
      listCurrencies(),
      listCountries(),
    ]);
    return { languages, currencies, countries };
  }

  @Post("store-settings/language/:id")
  async setLanguageStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const languageId = num(id);
    if (languageId === undefined) throw apiError(404, "not_found", "اللغة مش موجودة.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setLanguageStatus } = await import("../queries/store-settings");
    try {
      await setLanguageStatus(languageId, input.status);
    } catch {
      throw apiError(409, "language_locked", "مش ممكن تقفل اللغة الافتراضية أو آخر لغة مفتوحة.");
    }
    return { ok: true };
  }

  @Post("store-settings/currency/:id")
  async setCurrencyStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const currencyId = num(id);
    if (currencyId === undefined) throw apiError(404, "not_found", "العملة مش موجودة.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setCurrencyStatus } = await import("../queries/store-settings");
    try {
      await setCurrencyStatus(currencyId, input.status);
    } catch {
      throw apiError(409, "currency_locked", "مش ممكن تقفل عملة المتجر أو آخر عملة مفتوحة.");
    }
    return { ok: true };
  }

  @Post("store-settings/country/:id")
  async setCountryStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const countryId = num(id);
    if (countryId === undefined) throw apiError(404, "not_found", "الدولة مش موجودة.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setCountryStatus } = await import("../queries/store-settings");
    await setCountryStatus(countryId, input.status);
    return { ok: true };
  }

  /** Tax rates, the geo zones they apply to, and the classes that use them. */
  @Get("taxes")
  async taxes(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listGeoZones, listTaxClasses, listTaxRates } = await import("../queries/taxes");
    const [rates, classes, zones] = await Promise.all([listTaxRates(), listTaxClasses(), listGeoZones()]);
    return { rates, classes, zones };
  }

  @Post("tax-rates")
  async createTaxRate(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(32),
        rate: z.number().min(0).max(100000),
        type: z.enum(["P", "F"]),
        geoZoneId: z.number().int().min(0),
      }),
      body,
    );
    const { createTaxRate } = await import("../queries/taxes");
    return { id: await createTaxRate(input) };
  }

  @Post("tax-rates/:id")
  async updateTaxRate(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const rateId = num(id);
    if (rateId === undefined) throw apiError(404, "not_found", "النسبة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(32).optional(),
        rate: z.number().min(0).max(100000).optional(),
        type: z.enum(["P", "F"]).optional(),
        geoZoneId: z.number().int().min(0).optional(),
      }),
      body,
    );
    const { updateTaxRate } = await import("../queries/taxes");
    await updateTaxRate(rateId, input);
    return { ok: true };
  }

  @Post("tax-rates/:id/delete")
  async deleteTaxRate(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const rateId = num(id);
    if (rateId === undefined) throw apiError(404, "not_found", "النسبة مش موجودة.");
    const { deleteTaxRate } = await import("../queries/taxes");
    try {
      await deleteTaxRate(rateId);
    } catch {
      throw apiError(409, "rate_in_use", "النسبة مستخدمة في فئة ضريبية، شيلها الأول.");
    }
    return { ok: true };
  }

  @Post("tax-classes")
  async createTaxClass(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        title: z.string().trim().min(1).max(32),
        description: z.string().trim().max(255).optional(),
      }),
      body,
    );
    const { createTaxClass } = await import("../queries/taxes");
    return { id: await createTaxClass({ title: input.title, description: input.description ?? "" }) };
  }

  @Post("tax-classes/:id")
  async updateTaxClass(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const classId = num(id);
    if (classId === undefined) throw apiError(404, "not_found", "الفئة مش موجودة.");
    const input = parseWith(
      z.object({
        title: z.string().trim().min(1).max(32).optional(),
        description: z.string().trim().max(255).optional(),
      }),
      body,
    );
    const { updateTaxClass } = await import("../queries/taxes");
    await updateTaxClass(classId, input);
    return { ok: true };
  }

  @Post("tax-classes/:id/delete")
  async deleteTaxClass(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const classId = num(id);
    if (classId === undefined) throw apiError(404, "not_found", "الفئة مش موجودة.");
    const { deleteTaxClass } = await import("../queries/taxes");
    try {
      await deleteTaxClass(classId);
    } catch {
      throw apiError(409, "class_in_use", "الفئة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  @Post("tax-classes/:id/rules")
  async addTaxRule(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const classId = num(id);
    if (classId === undefined) throw apiError(404, "not_found", "الفئة مش موجودة.");
    const input = parseWith(
      z.object({ rateId: z.number().int().positive(), based: z.enum(["shipping", "payment", "store"]) }),
      body,
    );
    const { addTaxRule } = await import("../queries/taxes");
    return { id: await addTaxRule(classId, input.rateId, input.based) };
  }

  @Post("tax-rules/:id/delete")
  async deleteTaxRule(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const ruleId = num(id);
    if (ruleId === undefined) throw apiError(404, "not_found", "القاعدة مش موجودة.");
    const { deleteTaxRule } = await import("../queries/taxes");
    await deleteTaxRule(ruleId);
    return { ok: true };
  }

  /** The statuses an order moves through, with how many orders sit in each. */
  /** The extra customer fields, with their choices and per-group requirements. */
  @Get("custom-fields")
  async customFields(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listCustomFields } = await import("../queries/custom-fields");
    return { rows: await listCustomFields() };
  }

  @Post("custom-fields")
  async createCustomField(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(customFieldSchema, body);
    const { createCustomField } = await import("../queries/custom-fields");
    return { id: await createCustomField(input) };
  }

  @Post("custom-fields/:id")
  async updateCustomField(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const fieldId = num(id);
    if (fieldId === undefined) throw apiError(404, "not_found", "الحقل مش موجود.");
    const input = parseWith(customFieldSchema, body);
    const { updateCustomField } = await import("../queries/custom-fields");
    await updateCustomField(fieldId, input);
    return { ok: true };
  }

  @Post("custom-fields/:id/delete")
  async deleteCustomField(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const fieldId = num(id);
    if (fieldId === undefined) throw apiError(404, "not_found", "الحقل مش موجود.");
    const { deleteCustomField } = await import("../queries/custom-fields");
    await deleteCustomField(fieldId);
    return { ok: true };
  }

  /** The marketing campaigns the store tracks, with their click and order counts. */
  @Get("marketing")
  async marketing(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listMarketing } = await import("../queries/marketing");
    return { rows: await listMarketing() };
  }

  @Post("marketing")
  async createMarketing(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(marketingSchema, body);
    const { createMarketing } = await import("../queries/marketing");
    return { id: await createMarketing(input) };
  }

  @Post("marketing/:id")
  async updateMarketing(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const marketingId = num(id);
    if (marketingId === undefined) throw apiError(404, "not_found", "الحملة مش موجودة.");
    const input = parseWith(marketingSchema, body);
    const { updateMarketing } = await import("../queries/marketing");
    await updateMarketing(marketingId, input);
    return { ok: true };
  }

  @Post("marketing/:id/delete")
  async deleteMarketing(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const marketingId = num(id);
    if (marketingId === undefined) throw apiError(404, "not_found", "الحملة مش موجودة.");
    const { deleteMarketing } = await import("../queries/marketing");
    await deleteMarketing(marketingId);
    return { ok: true };
  }

  /** The voucher designs, name per language plus the printed image. */
  @Get("voucher-themes")
  async voucherThemes(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listVoucherThemes } = await import("../queries/voucher-themes");
    return { rows: await listVoucherThemes() };
  }

  @Post("voucher-themes")
  async createVoucherTheme(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(voucherThemeSchema, body);
    const { createVoucherTheme } = await import("../queries/voucher-themes");
    return { id: await createVoucherTheme(input) };
  }

  @Post("voucher-themes/:id")
  async updateVoucherTheme(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const themeId = num(id);
    if (themeId === undefined) throw apiError(404, "not_found", "القالب مش موجود.");
    const input = parseWith(voucherThemeSchema, body);
    const { updateVoucherTheme } = await import("../queries/voucher-themes");
    await updateVoucherTheme(themeId, input);
    return { ok: true };
  }

  @Post("voucher-themes/:id/delete")
  async deleteVoucherTheme(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const themeId = num(id);
    if (themeId === undefined) throw apiError(404, "not_found", "القالب مش موجود.");
    const { deleteVoucherTheme } = await import("../queries/voucher-themes");
    try {
      await deleteVoucherTheme(themeId);
    } catch {
      throw apiError(409, "voucher_theme_in_use", "فيه كروت هدايا على القالب ده، متقدرش يتحذف.");
    }
    return { ok: true };
  }

  /** The store's own locations, with the old editor's eight fields. */
  @Get("locations")
  async locations(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listLocations } = await import("../queries/locations");
    return { rows: await listLocations() };
  }

  @Post("locations")
  async createLocation(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(locationSchema, body);
    const { createLocation } = await import("../queries/locations");
    return { id: await createLocation(input) };
  }

  @Post("locations/:id")
  async updateLocation(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const locationId = num(id);
    if (locationId === undefined) throw apiError(404, "not_found", "الموقع مش موجود.");
    const input = parseWith(locationSchema, body);
    const { updateLocation } = await import("../queries/locations");
    await updateLocation(locationId, input);
    return { ok: true };
  }

  @Post("locations/:id/delete")
  async deleteLocation(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const locationId = num(id);
    if (locationId === undefined) throw apiError(404, "not_found", "الموقع مش موجود.");
    const { deleteLocation } = await import("../queries/locations");
    await deleteLocation(locationId);
    return { ok: true };
  }

  /** The languages the store runs in. */
  @Get("languages")
  async languages(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listAdminLanguages } = await import("../queries/languages-admin");
    return { rows: await listAdminLanguages() };
  }

  @Post("languages")
  async createLanguage(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(languageSchema, body);
    const { createLanguage } = await import("../queries/languages-admin");
    return { id: await createLanguage(input) };
  }

  @Post("languages/:id")
  async updateLanguage(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const languageId = num(id);
    if (languageId === undefined) throw apiError(404, "not_found", "اللغة مش موجودة.");
    const input = parseWith(languageSchema, body);
    const { updateLanguage } = await import("../queries/languages-admin");
    await updateLanguage(languageId, input);
    return { ok: true };
  }

  @Post("languages/:id/delete")
  async deleteLanguage(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const languageId = num(id);
    if (languageId === undefined) throw apiError(404, "not_found", "اللغة مش موجودة.");
    const { deleteLanguage } = await import("../queries/languages-admin");
    try {
      await deleteLanguage(languageId);
    } catch {
      throw apiError(409, "language_in_use", "فيه محتوى مكتوب باللغة دي، متقدرش تتحذف.");
    }
    return { ok: true };
  }

  /** The shipping zones, with their country/region membership. */
  @Get("geo-zones")
  async geoZones(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listGeoZones } = await import("../queries/geo-zones");
    return { rows: await listGeoZones() };
  }

  @Post("geo-zones")
  async createGeoZone(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(geoZoneSchema, body);
    const { createGeoZone } = await import("../queries/geo-zones");
    return { id: await createGeoZone(input) };
  }

  @Post("geo-zones/:id")
  async updateGeoZone(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const geoZoneId = num(id);
    if (geoZoneId === undefined) throw apiError(404, "not_found", "المنطقة الجغرافية مش موجودة.");
    const input = parseWith(geoZoneSchema, body);
    const { updateGeoZone } = await import("../queries/geo-zones");
    await updateGeoZone(geoZoneId, input);
    return { ok: true };
  }

  @Post("geo-zones/:id/delete")
  async deleteGeoZone(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const geoZoneId = num(id);
    if (geoZoneId === undefined) throw apiError(404, "not_found", "المنطقة الجغرافية مش موجودة.");
    const { deleteGeoZone } = await import("../queries/geo-zones");
    try {
      await deleteGeoZone(geoZoneId);
    } catch {
      throw apiError(409, "geo_zone_in_use", "فيه فئات ضريبة على المنطقة دي، شيلها الأول.");
    }
    return { ok: true };
  }

  /** The regions inside each country, as the old admin lists them. */
  @Get("zones")
  async zones(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listZones } = await import("../queries/zones");
    return { rows: await listZones() };
  }

  @Post("zones")
  async createZone(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(zoneSchema, body);
    const { createZone } = await import("../queries/zones");
    return { id: await createZone(input) };
  }

  @Post("zones/:id")
  async updateZone(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const zoneId = num(id);
    if (zoneId === undefined) throw apiError(404, "not_found", "المنطقة مش موجودة.");
    const input = parseWith(zoneSchema, body);
    const { updateZone } = await import("../queries/zones");
    await updateZone(zoneId, input);
    return { ok: true };
  }

  @Post("zones/:id/delete")
  async deleteZone(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const zoneId = num(id);
    if (zoneId === undefined) throw apiError(404, "not_found", "المنطقة مش موجودة.");
    const { deleteZone } = await import("../queries/zones");
    try {
      await deleteZone(zoneId);
    } catch {
      throw apiError(409, "zone_in_use", "فيه عناوين على المنطقة دي، متقدرش تتحذف.");
    }
    return { ok: true };
  }

  /** The currencies the store prices in, with the old editor's own fields. */
  @Get("currencies")
  async currencies(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listCurrencies } = await import("../queries/currencies");
    return { rows: await listCurrencies() };
  }

  @Post("currencies")
  async createCurrency(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(currencySchema, body);
    const { createCurrency } = await import("../queries/currencies");
    return { id: await createCurrency(input) };
  }

  @Post("currencies/:id")
  async updateCurrency(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const currencyId = num(id);
    if (currencyId === undefined) throw apiError(404, "not_found", "العملة مش موجودة.");
    const input = parseWith(currencySchema, body);
    const { updateCurrency } = await import("../queries/currencies");
    await updateCurrency(currencyId, input);
    return { ok: true };
  }

  @Post("currencies/:id/delete")
  async deleteCurrency(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const currencyId = num(id);
    if (currencyId === undefined) throw apiError(404, "not_found", "العملة مش موجودة.");
    const { deleteCurrency } = await import("../queries/currencies");
    try {
      await deleteCurrency(currencyId);
    } catch {
      throw apiError(409, "currency_in_use", "فيه طلبات بالعملة دي، متقدرش تتحذف.");
    }
    return { ok: true };
  }

  /** The countries the store ships to, with the old admin's own editor fields. */
  @Get("countries")
  async countries(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listCountries } = await import("../queries/countries");
    return { rows: await listCountries() };
  }

  @Post("countries")
  async createCountry(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(countrySchema, body);
    const { createCountry } = await import("../queries/countries");
    return { id: await createCountry(input) };
  }

  @Post("countries/:id")
  async updateCountry(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const countryId = num(id);
    if (countryId === undefined) throw apiError(404, "not_found", "الدولة مش موجودة.");
    const input = parseWith(countrySchema, body);
    const { updateCountry } = await import("../queries/countries");
    await updateCountry(countryId, input);
    return { ok: true };
  }

  @Post("countries/:id/delete")
  async deleteCountry(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const countryId = num(id);
    if (countryId === undefined) throw apiError(404, "not_found", "الدولة مش موجودة.");
    const { deleteCountry } = await import("../queries/countries");
    try {
      await deleteCountry(countryId);
    } catch {
      throw apiError(409, "country_in_use", "فيه مناطق أو عناوين على الدولة دي، شيلها الأول.");
    }
    return { ok: true };
  }

  /** Return statuses: the list endpoint above feeds the returns screen, these three edit it. */
  @Post("return-statuses")
  async returnStatusCreate(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { createLookup } = await import("../queries/localisation");
    return { id: await createLookup("status", input.name) };
  }

  @Post("return-statuses/:id")
  async returnStatusRename(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { renameLookup } = await import("../queries/localisation");
    await renameLookup("status", rowId, input.name);
    return { ok: true };
  }

  @Post("return-statuses/:id/delete")
  async returnStatusDelete(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const { deleteLookup } = await import("../queries/localisation");
    try {
      await deleteLookup("status", rowId);
    } catch {
      throw apiError(409, "lookup_in_use", "فيه مرتجعات على الحالة دي، انقلها الأول.");
    }
    return { ok: true };
  }

  /** أسباب الإرجاع — the return look-up lists, one row per language. */
  @Get("return-reasons")
  async reasonList(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listLookup } = await import("../queries/localisation");
    return { rows: await listLookup("reason") };
  }

  @Post("return-reasons")
  async reasonCreate(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { createLookup } = await import("../queries/localisation");
    return { id: await createLookup("reason", input.name) };
  }

  @Post("return-reasons/:id")
  async reasonRename(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { renameLookup } = await import("../queries/localisation");
    await renameLookup("reason", rowId, input.name);
    return { ok: true };
  }

  @Post("return-reasons/:id/delete")
  async reasonDelete(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const { deleteLookup } = await import("../queries/localisation");
    try {
      await deleteLookup("reason", rowId);
    } catch {
      throw apiError(409, "lookup_in_use", "فيه مرتجعات على القيمة دي، انقلها الأول.");
    }
    return { ok: true };
  }

  /** تحرير إرجاع المنتج — the return look-up lists, one row per language. */
  @Get("return-actions")
  async actionList(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listLookup } = await import("../queries/localisation");
    return { rows: await listLookup("action") };
  }

  @Post("return-actions")
  async actionCreate(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { createLookup } = await import("../queries/localisation");
    return { id: await createLookup("action", input.name) };
  }

  @Post("return-actions/:id")
  async actionRename(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { renameLookup } = await import("../queries/localisation");
    await renameLookup("action", rowId, input.name);
    return { ok: true };
  }

  @Post("return-actions/:id/delete")
  async actionDelete(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const rowId = num(id);
    if (rowId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const { deleteLookup } = await import("../queries/localisation");
    try {
      await deleteLookup("action", rowId);
    } catch {
      throw apiError(409, "lookup_in_use", "فيه مرتجعات على القيمة دي، انقلها الأول.");
    }
    return { ok: true };
  }

  /**
   * The old order-status colours, as the store keeps them.
   *
   * `order_status_color_picker` holds a background and a font colour per order status id, and
   * `order_status_color_display` says where they show. The old admin coloured the status in its
   * lists and dropdowns from exactly these values, so they are read here rather than restyled.
   */
  @Get("order-status-colours")
  async orderStatusColours(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { readSetting } = await import("../queries/store-settings");
    const [enabled, display, picker] = await Promise.all([
      readSetting("order_status_color_status"),
      readSetting("order_status_color_display"),
      readSetting("order_status_color_picker"),
    ]);
    const colours: Record<string, { background: string; font: string }> = {};
    try {
      const parsed = JSON.parse(picker) as Record<string, { background_color?: string; font_color?: string }>;
      for (const [id, value] of Object.entries(parsed)) {
        const background = String(value?.background_color ?? "").trim();
        const font = String(value?.font_color ?? "").trim();
        if (background !== "" && font !== "") colours[id] = { background, font };
      }
    } catch {
      // A setting that is not JSON colours nothing rather than breaking the list.
    }
    let where: string[] = [];
    try {
      const parsed = JSON.parse(display) as unknown;
      if (Array.isArray(parsed)) where = parsed.map((value) => String(value));
    } catch {
      where = [];
    }
    return { enabled: enabled === "1", display: where, colours };
  }

  @Get("order-statuses")
  async orderStatuses(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listOrderStatuses } = await import("../queries/order-statuses");
    return { rows: await listOrderStatuses() };
  }

  @Post("order-statuses")
  async createOrderStatus(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { createOrderStatus } = await import("../queries/order-statuses");
    return { id: await createOrderStatus(input.name) };
  }

  @Post("order-statuses/:id")
  async renameOrderStatus(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const statusId = num(id);
    if (statusId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(32) }), body);
    const { renameOrderStatus } = await import("../queries/order-statuses");
    await renameOrderStatus(statusId, input.name);
    return { ok: true };
  }

  @Post("order-statuses/:id/delete")
  async deleteOrderStatus(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const statusId = num(id);
    if (statusId === undefined) throw apiError(404, "not_found", "الحالة مش موجودة.");
    const { deleteOrderStatus } = await import("../queries/order-statuses");
    try {
      await deleteOrderStatus(statusId);
    } catch {
      throw apiError(409, "status_in_use", "فيه طلبات على الحالة دي، انقلها الأول.");
    }
    return { ok: true };
  }

  /** Customer groups, with how many customers each one holds. */
  @Get("customer-groups")
  async customerGroups(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listCustomerGroups } = await import("../queries/customer-groups");
    return { rows: await listCustomerGroups() };
  }

  @Post("customer-groups")
  async createCustomerGroup(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(32),
        description: z.string().trim().max(255).optional(),
      }),
      body,
    );
    const { createCustomerGroup } = await import("../queries/customer-groups");
    return { id: await createCustomerGroup({ name: input.name, description: input.description ?? "" }) };
  }

  @Post("customer-groups/:id")
  async updateCustomerGroup(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(32).optional(),
        description: z.string().trim().max(255).optional(),
        approval: z.boolean().optional(),
      }),
      body,
    );
    const { updateCustomerGroup } = await import("../queries/customer-groups");
    await updateCustomerGroup(groupId, input);
    return { ok: true };
  }

  @Post("customer-groups/:id/delete")
  async deleteCustomerGroup(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const { deleteCustomerGroup } = await import("../queries/customer-groups");
    try {
      await deleteCustomerGroup(groupId);
    } catch {
      throw apiError(409, "group_in_use", "المجموعة فيها عملاء، انقلهم الأول.");
    }
    return { ok: true };
  }

  /** Points balances, and one customer's point history. */
  @Get("rewards")
  async rewards(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listRewards } = await import("../queries/customer-groups");
    return { rows: await listRewards() };
  }

  @Get("rewards/:customerId")
  async rewardHistory(
    @Headers("authorization") authorization: string | undefined,
    @Param("customerId") customerIdParam: string,
  ) {
    await this.admin.state(this.token(authorization));
    const customerId = num(customerIdParam);
    if (customerId === undefined) throw apiError(404, "not_found", "العميل مش موجود.");
    const { customerRewardHistory } = await import("../queries/customer-groups");
    return { rows: await customerRewardHistory(customerId) };
  }

  @Post("rewards/:customerId")
  async addReward(
    @Headers("authorization") authorization: string | undefined,
    @Param("customerId") customerIdParam: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const customerId = num(customerIdParam);
    if (customerId === undefined) throw apiError(404, "not_found", "العميل مش موجود.");
    const input = parseWith(
      z.object({
        points: z.number().int().min(-100000).max(100000),
        description: z.string().trim().min(1).max(255),
      }),
      body,
    );
    const { addRewardPoints } = await import("../queries/customer-groups");
    await addRewardPoints(customerId, input.points, input.description);
    return { ok: true };
  }

  /** Product options, with the values each one offers. */
  @Get("options")
  async options(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listOptions } = await import("../queries/options");
    return { rows: await listOptions() };
  }

  @Post("options")
  async createOption(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const { OPTION_TYPES, createOption } = await import("../queries/options");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(128),
        type: z.enum(OPTION_TYPES),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    return { id: await createOption(input.name, input.type, input.sortOrder ?? 0) };
  }

  @Post("options/:id")
  async updateOption(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const optionId = num(id);
    if (optionId === undefined) throw apiError(404, "not_found", "الخيار مش موجود.");
    const { OPTION_TYPES, updateOption } = await import("../queries/options");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(128).optional(),
        type: z.enum(OPTION_TYPES).optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    await updateOption(optionId, input);
    return { ok: true };
  }

  @Post("options/:id/delete")
  async deleteOption(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const optionId = num(id);
    if (optionId === undefined) throw apiError(404, "not_found", "الخيار مش موجود.");
    const { deleteOption } = await import("../queries/options");
    try {
      await deleteOption(optionId);
    } catch {
      throw apiError(409, "option_in_use", "الخيار مستخدم في منتجات، شيله من المنتجات الأول.");
    }
    return { ok: true };
  }

  @Post("options/:id/values")
  async createOptionValue(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const optionId = num(id);
    if (optionId === undefined) throw apiError(404, "not_found", "الخيار مش موجود.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { createOptionValue } = await import("../queries/options");
    return { id: await createOptionValue(optionId, input.name) };
  }

  @Post("option-values/:id")
  async renameOptionValue(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const valueId = num(id);
    if (valueId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(128) }), body);
    const { renameOptionValue } = await import("../queries/options");
    await renameOptionValue(valueId, input.name);
    return { ok: true };
  }

  @Post("option-values/:id/delete")
  async deleteOptionValue(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const valueId = num(id);
    if (valueId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const { deleteOptionValue } = await import("../queries/options");
    try {
      await deleteOptionValue(valueId);
    } catch {
      throw apiError(409, "value_in_use", "القيمة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  /** Attribute groups and the attributes inside them. */
  @Get("attributes")
  async attributes(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listAttributeGroups, listAttributes } = await import("../queries/attributes");
    const [rows, groups] = await Promise.all([listAttributes(), listAttributeGroups()]);
    return { rows, groups };
  }

  @Post("attributes")
  async createAttributeGroup(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createAttributeGroup } = await import("../queries/attributes");
    return { id: await createAttributeGroup(input.name) };
  }

  @Post("attributes/:id")
  async renameAttributeGroup(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { renameAttributeGroup } = await import("../queries/attributes");
    await renameAttributeGroup(groupId, input.name);
    return { ok: true };
  }

  @Post("attributes/:id/delete")
  async deleteAttributeGroup(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const { deleteAttributeGroup } = await import("../queries/attributes");
    try {
      await deleteAttributeGroup(groupId);
    } catch {
      throw apiError(409, "group_in_use", "المجموعة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  @Post("attributes/:id/values")
  async createAttribute(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createAttribute } = await import("../queries/attributes");
    return { id: await createAttribute(groupId, input.name, input.sortOrder ?? 0) };
  }

  @Post("attribute-values/:id")
  async renameAttribute(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const attributeId = num(id);
    if (attributeId === undefined) throw apiError(404, "not_found", "الخاصية مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        groupId: z.number().int().positive().optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateAttribute } = await import("../queries/attributes");
    await updateAttribute(attributeId, input);
    return { ok: true };
  }

  @Post("attribute-values/:id/delete")
  async deleteAttribute(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const attributeId = num(id);
    if (attributeId === undefined) throw apiError(404, "not_found", "الخاصية مش موجودة.");
    const { deleteAttribute } = await import("../queries/attributes");
    try {
      await deleteAttribute(attributeId);
    } catch {
      throw apiError(409, "attribute_in_use", "الخاصية مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  /** Filter groups and the filters inside them. */
  @Get("filters")
  async filters(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listFilterGroups, listFilters } = await import("../queries/filters");
    const [rows, groups] = await Promise.all([listFilters(), listFilterGroups()]);
    return { rows, groups };
  }

  @Post("filters")
  async createFilterGroup(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createFilterGroup } = await import("../queries/filters");
    return { id: await createFilterGroup(input.name) };
  }

  @Post("filters/:id")
  async renameFilterGroup(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { renameFilterGroup } = await import("../queries/filters");
    await renameFilterGroup(groupId, input.name);
    return { ok: true };
  }

  @Post("filters/:id/delete")
  async deleteFilterGroup(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const { deleteFilterGroup } = await import("../queries/filters");
    try {
      await deleteFilterGroup(groupId);
    } catch {
      throw apiError(409, "group_in_use", "المجموعة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  @Post("filters/:id/values")
  async createFilter(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const groupId = num(id);
    if (groupId === undefined) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createFilter } = await import("../queries/filters");
    return { id: await createFilter(groupId, input.name, input.sortOrder ?? 0) };
  }

  @Post("filter-values/:id")
  async renameFilter(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const filterId = num(id);
    if (filterId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        groupId: z.number().int().positive().optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateFilter } = await import("../queries/filters");
    await updateFilter(filterId, input);
    return { ok: true };
  }

  @Post("filter-values/:id/delete")
  async deleteFilter(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const filterId = num(id);
    if (filterId === undefined) throw apiError(404, "not_found", "القيمة مش موجودة.");
    const { deleteFilter } = await import("../queries/filters");
    try {
      await deleteFilter(filterId);
    } catch {
      throw apiError(409, "filter_in_use", "القيمة مستخدمة في منتجات، شيلها من المنتجات الأول.");
    }
    return { ok: true };
  }

  /** Recurring payment profiles, as the old admin lists them. */
  @Get("recurring")
  async recurring(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { recurringRows } = await import("../admin/recurring");
    return { rows: await recurringRows() };
  }

  @Post("recurring")
  async createRecurring(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(255),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createRecurring } = await import("../admin/recurring");
    return { id: await createRecurring(input.name, input.sortOrder ?? 0) };
  }

  @Post("recurring/:id")
  async updateRecurring(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const recurringId = num(id);
    if (recurringId === undefined) throw apiError(404, "not_found", "المدفوعات المتكررة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(255).optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
        status: z.boolean().optional(),
      }),
      body,
    );
    const { updateRecurring } = await import("../admin/recurring");
    await updateRecurring(recurringId, input);
    return { ok: true };
  }

  @Post("recurring/:id/delete")
  async deleteRecurring(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const recurringId = num(id);
    if (recurringId === undefined) throw apiError(404, "not_found", "المدفوعات المتكررة مش موجودة.");
    const { deleteRecurring } = await import("../admin/recurring");
    await deleteRecurring(recurringId);
    return { ok: true };
  }

  /** The orders sold on a recurring profile. */
  @Get("order-recurring")
  async orderRecurring(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { orderRecurringRows } = await import("../admin/recurring");
    return { rows: await orderRecurringRows() };
  }

  /** The store's translation overrides, as the old «محرر اللغات» lists them. */
  @Get("translations")
  async translations(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { translationRows, translationTargets } = await import("../admin/translations");
    const [rows, targets] = await Promise.all([translationRows(), translationTargets()]);
    return { rows, ...targets };
  }

  @Post("translations")
  async createTranslation(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({
        storeId: z.number().int().positive(),
        languageId: z.number().int().positive(),
        route: z.string().trim().min(1).max(64),
        key: z.string().trim().min(1).max(64),
        value: z.string().max(65535),
      }),
      body,
    );
    const { createTranslation } = await import("../admin/translations");
    return { id: await createTranslation(input) };
  }

  @Post("translations/:id")
  async updateTranslation(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const translationId = num(id);
    if (translationId === undefined) throw apiError(404, "not_found", "الترجمة مش موجودة.");
    const input = parseWith(z.object({ value: z.string().max(65535) }), body);
    const { updateTranslation } = await import("../admin/translations");
    await updateTranslation(translationId, input.value);
    return { ok: true };
  }

  @Post("translations/:id/delete")
  async deleteTranslation(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const translationId = num(id);
    if (translationId === undefined) throw apiError(404, "not_found", "الترجمة مش موجودة.");
    const { deleteTranslation } = await import("../admin/translations");
    await deleteTranslation(translationId);
    return { ok: true };
  }

  /** The error report, as the old «تقرير الأخطاء» prints it. */
  @Get("error-log")
  async errorLog(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { readErrorLog } = await import("../admin/error-log");
    return readErrorLog();
  }

  /** Installed modifications, as the old «ادارة التعديلات» lists them. */
  @Get("modifications")
  async modifications(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { modificationRows } = await import("../admin/system-lists");
    return { rows: await modificationRows() };
  }

  @Post("modifications/:id")
  async updateModification(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const modificationId = num(id);
    if (modificationId === undefined) throw apiError(404, "not_found", "التعديل مش موجود.");
    const input = parseWith(z.object({ status: z.boolean() }), body);
    const { setModificationStatus } = await import("../admin/system-lists");
    await setModificationStatus(modificationId, input.status);
    return { ok: true };
  }

  @Post("modifications/:id/delete")
  async deleteModification(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const modificationId = num(id);
    if (modificationId === undefined) throw apiError(404, "not_found", "التعديل مش موجود.");
    const { deleteModification } = await import("../admin/system-lists");
    await deleteModification(modificationId);
    return { ok: true };
  }

  /** Event hooks, as the old «الاحداث» lists them. */
  @Get("events")
  async events(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { eventRows } = await import("../admin/system-lists");
    return { rows: await eventRows() };
  }

  @Post("events")
  async createEvent(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({ code: z.string().trim().min(1).max(64), sortOrder: z.number().int().min(0).max(9999).optional() }),
      body,
    );
    const { createEvent } = await import("../admin/system-lists");
    return { id: await createEvent(input.code, input.sortOrder ?? 0) };
  }

  @Post("events/:id")
  async updateEvent(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const eventId = num(id);
    if (eventId === undefined) throw apiError(404, "not_found", "الحدث مش موجود.");
    const input = parseWith(
      z.object({
        code: z.string().trim().min(1).max(64).optional(),
        status: z.boolean().optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateEvent } = await import("../admin/system-lists");
    await updateEvent(eventId, input);
    return { ok: true };
  }

  @Post("events/:id/delete")
  async deleteEvent(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const eventId = num(id);
    if (eventId === undefined) throw apiError(404, "not_found", "الحدث مش موجود.");
    const { deleteEvent } = await import("../admin/system-lists");
    await deleteEvent(eventId);
    return { ok: true };
  }

  /** Carts left behind, as the old «السلات المتروكة» lists them. */
  @Get("cart-history")
  async cartHistory(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { cartHistoryRows } = await import("../admin/system-lists");
    return { rows: await cartHistoryRows() };
  }

  /** WhatsApp messages the store sent, as the old «الرسائل المرسلة» lists them. */
  @Get("waclient-history")
  async waclientHistory(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { waclientHistoryRows } = await import("../admin/system-lists");
    return { rows: await waclientHistoryRows() };
  }

  /** Seller products, as the old «منتجات البائع» lists them. */
  @Get("seller-products")
  async sellerProducts(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { sellerProductRows } = await import("../admin/multivendor");
    return { rows: await sellerProductRows() };
  }

  /** Seller enquiries, as the old «رسائل البائع» lists them. */
  /** إضافة: create a customer, as the old core customer form does. POST only. */
  @Post("customers")
  createCustomer(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.admin.createCustomer(this.token(authorization), body ?? {});
  }

  /** حذف: the confirm screen's facts. Reading only. */
  @Get("sellers/:id/delete")
  sellerDeleteInfo(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
  ) {
    return this.admin.sellerDeleteInfo(this.token(authorization), Number(id));
  }

  /** حذف: the old cascade, POST only, and only with an explicit confirm flag. */
  @Post("sellers/:id/delete")
  deleteSeller(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: { deleteProducts?: boolean; confirm?: boolean },
  ) {
    return this.admin.deleteSeller(this.token(authorization), Number(id), body ?? {});
  }

  /** رسائل البائع: one seller's thread, the old list's eye. */
  @Get("seller-enquiries/:sellerId")
  async sellerEnquiryThread(
    @Headers("authorization") authorization: string | undefined,
    @Param("sellerId") sellerId: string,
  ) {
    return this.admin.sellerEnquiryThread(this.token(authorization), Number(sellerId));
  }

  @Get("seller-enquiries")
  async sellerEnquiries(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { sellerEnquiryRows } = await import("../admin/multivendor");
    return { rows: await sellerEnquiryRows() };
  }

  /** Seller order shares, as the old «طلبات المبيعات» lists them. */
  @Get("seller-orders")
  async sellerOrders(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { sellerOrderRows } = await import("../admin/multivendor");
    return { rows: await sellerOrderRows() };
  }

  /** Reviews of seller stores, as the old «تقييمات البائع» lists them. */
  @Get("seller-reviews")
  async sellerReviews(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { sellerReviewRows } = await import("../admin/multivendor");
    return { rows: await sellerReviewRows() };
  }

  /** Seller plan subscriptions, as the old «اشتراكات البائع» lists them. */
  /** خطة: assign a plan to a seller. */
  @Post("sellers/:id/plan")
  assignSellerPlan(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: { planId?: number; startNow?: boolean; status?: boolean },
  ) {
    return this.admin.assignSellerPlan(this.token(authorization), Number(id), body ?? {});
  }

  /** إرسال رسالة: store a message for a seller (no mail). */
  @Post("sellers/:id/message")
  sendSellerMessage(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: { message?: string },
  ) {
    return this.admin.sendSellerMessage(this.token(authorization), Number(id), body ?? {});
  }

  /** إرسال رسالة إلى كل البائع: the old list's green button. */
  @Post("seller-enquiries/message-all")
  sendSellerMessageToAll(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { message?: string },
  ) {
    return this.admin.sendSellerMessageToAll(this.token(authorization), body ?? {});
  }

  /** عرض الاشتراك: one seller's plans, as the old viewAllPlan screen shows them. */
  @Get("sellers/:id/plan")
  sellerPlan(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
  ) {
    return this.admin.sellerPlan(this.token(authorization), Number(id));
  }

  @Get("seller-subscriptions")
  async sellerSubscriptions(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { sellerSubscriptionRows } = await import("../admin/multivendor");
    return { rows: await sellerSubscriptionRows() };
  }

  /** Installed extensions by type, as the old «الاضافات» lists them. */
  @Get("extensions")
  async extensions(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { extensionGroups } = await import("../admin/system-lists");
    return { groups: await extensionGroups() };
  }

  /** The customer editor's save: the customer, and the seller block when it is on. */
  @Post("customers/:id/details")
  async updateCustomerDetails(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const customerId = num(id);
    if (customerId === undefined) throw apiError(404, "not_found", "العميل مش موجود.");
    const input = parseWith(
      z.object({
        firstname: z.string().trim().min(1).max(32),
        lastname: z.string().trim().min(1).max(32),
        email: z.string().trim().email().max(96),
        telephone: z.string().trim().max(32),
        status: z.boolean(),
        customerGroupId: z.number().int().positive(),
        isSeller: z.boolean(),
        storeName: z.string().trim().max(255),
        commission: z.number().min(0).max(100).optional(),
      }),
      body,
    );
    const { updateCustomerDetails } = await import("../admin/customer-edit");
    await updateCustomerDetails(customerId, input);
    return { ok: true };
  }

  /** Every brand, with how many products each one holds. */
  @Get("manufacturers")
  async manufacturers(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listAllManufacturers } = await import("../queries/manufacturers");
    return { rows: await listAllManufacturers() };
  }

  @Post("manufacturers")
  async createManufacturer(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.admin.state(this.token(authorization));
    const input = parseWith(
      z.object({ name: z.string().trim().min(1).max(64), image: z.string().trim().max(255).optional() }),
      body,
    );
    const { createManufacturer } = await import("../queries/manufacturers");
    return { id: await createManufacturer({ name: input.name, image: input.image ?? "" }) };
  }

  @Post("manufacturers/:id")
  async updateManufacturer(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.admin.state(this.token(authorization));
    const manufacturerId = num(id);
    if (manufacturerId === undefined) throw apiError(404, "not_found", "الماركة مش موجودة.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        image: z.string().trim().max(255).optional(),
      }),
      body,
    );
    const { updateManufacturer } = await import("../queries/manufacturers");
    await updateManufacturer(manufacturerId, input);
    return { ok: true };
  }

  @Post("manufacturers/:id/delete")
  async deleteManufacturer(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.admin.state(this.token(authorization));
    const manufacturerId = num(id);
    if (manufacturerId === undefined) throw apiError(404, "not_found", "الماركة مش موجودة.");
    const { deleteManufacturer } = await import("../queries/manufacturers");
    try {
      await deleteManufacturer(manufacturerId);
    } catch {
      throw apiError(409, "brand_in_use", "الماركة فيها منتجات، انقلها الأول.");
    }
    return { ok: true };
  }

  /** The store's admin accounts. */
  @Get("users")
  users(@Headers("authorization") authorization?: string) {
    return this.admin.users(this.token(authorization));
  }

  @Post("users")
  createUser(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.createUser(this.token(authorization), body);
  }

  @Post("users/:id")
  updateUser(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const adminId = num(id);
    if (adminId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    return this.admin.updateUser(this.token(authorization), adminId, body);
  }

  @Post("users/:id/delete")
  deleteUser(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const adminId = num(id);
    if (adminId === undefined) throw apiError(404, "not_found", "المستخدم مش موجود.");
    return this.admin.deleteUser(this.token(authorization), adminId);
  }

  /** Messages sent from the contact page, newest first. */
  @Get("messages")
  async messages(@Headers("authorization") authorization?: string) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const { listMessages } = await import("../store/contact");
    return { rows: await listMessages() };
  }

  /** Removes one contact message once it has been dealt with. */
  @Post("messages/:id/delete")
  async deleteMessage(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const messageId = num(id);
    if (messageId === undefined) throw apiError(404, "not_found", "الرسالة مش موجودة.");
    const { deleteMessage } = await import("../store/contact");
    await deleteMessage(messageId);
    return { ok: true };
  }

  @Get("settings")
  settings(@Headers("authorization") authorization?: string) {
    return this.admin.settings(this.token(authorization));
  }

  @Post("settings")
  saveSettings(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    return this.admin.saveSettings(this.token(authorization), body);
  }

  @Get("customers")
  customers(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.customers(this.token(authorization), { q: query.q, page: query.page });
  }

  @Get("customers/:id")
  customer(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
  ) {
    const customerId = num(id);
    if (customerId === undefined) throw apiError(404, "not_found", "العميل مش موجود.");
    return this.admin.customer(this.token(authorization), customerId);
  }

  @Get("products")
  products(
    @Headers("authorization") authorization: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.products(this.token(authorization), { q: query.q, page: query.page });
  }
}
