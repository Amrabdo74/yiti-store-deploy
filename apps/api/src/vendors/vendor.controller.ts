import { Body, Controller, Delete, Get, Param, Post, Query, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { z } from "zod";
import { apiError } from "../common/errors";
import { db } from "../common/db";
import { dbWritesEnabled } from "../common/flags";
import { parseWith } from "../common/zod";
import { num, str } from "../common/query";
import { LanguageService } from "../catalog/language.service";
import {
  listSellerCommissions,
  createSellerProduct,
  setSellerProductAttributes,
  setSellerProductDiscounts,
  setSellerProductImages,
  setSellerProductOptions,
  setSellerProductStores,
  listSellerOptionTree,
  listSellerStores,
  setSellerProductRelated,
  setSellerProductSpecials,
  listSellerOrders,
  listSellerPayments,
  listSellerProducts,
  registrationOptions,
} from "../queries/vendors";
import { MAX_IMAGE_BYTES, saveImage } from "../admin/product-images";
import { CurrentSeller, VendorGuard } from "./vendor.guard";
import { VendorAuthService } from "./vendor-auth.service";

/**
 * The seller side of the API.
 *
 * The web holds the seller cookie and forwards its token as a bearer header,
 * the same way the admin panel does. Everything here reads the seller's own
 * rows only: the id comes from the token, never from the request body.
 */
@Controller("seller")
export class VendorController {
  constructor(
    private readonly auth: VendorAuthService,
    private readonly language: LanguageService,
  ) {}

  @Post("register")
  register(@Body() body: unknown) {
    return this.auth.register(body);
  }

  /**
   * A shop's logo or banner, before the application is sent.
   *
   * The file is written to the host's own uploads folder and the caller gets the
   * path back to put in the registration request, the way the old store stored a
   * relative path in the shop row. Nothing here touches the database.
   */
  @Post("register/upload")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_IMAGE_BYTES } }))
  upload(
    @UploadedFile() file: { mimetype: string; size: number; buffer: Buffer } | undefined,
    @Body() body: Record<string, string>,
  ) {
    if (!file) throw apiError(400, "no_file", "اختار صورة الأول.");
    const kind = body?.kind === "banner" ? "banner" : "logo";
    return saveImage(file, `sellers/${kind}`);
  }

  /** Countries, and the zones of one country, for the registration form. */
  @Get("register/options")
  options(@Query() query: Record<string, string>) {
    return registrationOptions(num(query.country));
  }

  @Post("auth/login")
  login(@Body() body: unknown) {
    return this.auth.login(body);
  }

  @Post("auth/otp/request")
  requestOtp(@Body() body: unknown) {
    return this.auth.requestOtp(body);
  }

  @Post("auth/otp/verify")
  verifyOtp(@Body() body: unknown) {
    return this.auth.verifyOtp(body);
  }

  @Get("products")
  @UseGuards(VendorGuard)
  async products(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listSellerProducts(sellerId, {
      languageId: resolved.id,
      q: str(query.q),
      page: num(query.page),
      perPage: num(query.perPage),
    });
  }

  /** A new product for this shop; it waits for the admin's approval. */
  @Post("products")
  @UseGuards(VendorGuard)
  async createProduct(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) {
      throw apiError(503, "writes_disabled", "إضافة المنتجات مقفولة مؤقتًا في البيئة دي.");
    }
    const input = parseWith(
      z.object({
        name: z.string().trim().min(2).max(255),
        description: z.string().trim().max(20000).default(""),
        model: z.string().trim().max(64).default(""),
        sku: z.string().trim().max(64).default(""),
        price: z.coerce.number().min(0).max(1_000_000),
        quantity: z.coerce.number().int().min(0).max(1_000_000),
        categoryIds: z.array(z.coerce.number().int().positive()).max(20).default([]),
        metaTitle: z.string().trim().max(255).default(""),
        metaDescription: z.string().trim().max(255).default(""),
        metaKeyword: z.string().trim().max(255).default(""),
        rewardPoints: z.coerce.number().int().min(0).max(100000).default(0),
      }),
      body,
    );
    const resolved = await this.language.resolve();
    return createSellerProduct(sellerId, input, resolved.id);
  }

  @Post("products/:id/attributes")
  @UseGuards(VendorGuard)
  async saveAttributes(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({
        attributes: z
          .array(z.object({ attributeId: z.coerce.number().int().positive(), text: z.string().max(1000) }))
          .max(200)
          .default([]),
        removedAttributeIds: z.array(z.coerce.number().int().positive()).max(200).default([]),
      }),
      body,
    );
    const resolved = await this.language.resolve();
    return setSellerProductAttributes(
      sellerId,
      num(id) ?? 0,
      resolved.id,
      input.attributes,
      input.removedAttributeIds,
    );
  }

  @Get("option-tree")
  @UseGuards(VendorGuard)
  async optionTree(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return { options: await listSellerOptionTree(sellerId, resolved.id) };
  }

  @Post("products/:id/options")
  @UseGuards(VendorGuard)
  async saveOptions(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({
        options: z
          .array(
            z.object({
              optionId: z.coerce.number().int().positive(),
              required: z.boolean().default(false),
              valueIds: z.array(z.coerce.number().int().positive()).max(100).default([]),
            }),
          )
          .max(30)
          .default([]),
        removedIds: z.array(z.coerce.number().int().positive()).max(30).default([]),
      }),
      body,
    );
    return setSellerProductOptions(sellerId, num(id) ?? 0, input.options, input.removedIds);
  }

  @Get("products/:id/stores")
  @UseGuards(VendorGuard)
  async productStores(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    const productId = num(id) ?? 0;
    const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
    if (owned === 0) throw apiError(404, "not_found", "المنتج مش موجود في متجرك.");
    return { rows: await listSellerStores(productId) };
  }

  @Post("products/:id/stores")
  @UseGuards(VendorGuard)
  async saveStores(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({ storeIds: z.array(z.coerce.number().int().min(0)).max(50).default([]) }),
      body,
    );
    return setSellerProductStores(sellerId, num(id) ?? 0, input.storeIds);
  }

  @Post("products/:id/images")
  @UseGuards(VendorGuard)
  async saveImages(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({
        images: z
          .array(z.object({ id: z.coerce.number().int().positive().optional(), image: z.string().max(255) }))
          .max(50)
          .default([]),
        removedIds: z.array(z.coerce.number().int().positive()).max(50).default([]),
      }),
      body,
    );
    return setSellerProductImages(sellerId, num(id) ?? 0, input.images, input.removedIds);
  }

  @Post("products/:id/related")
  @UseGuards(VendorGuard)
  async saveRelated(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({ relatedIds: z.array(z.coerce.number().int().positive()).max(50).default([]) }),
      body,
    );
    return setSellerProductRelated(sellerId, num(id) ?? 0, input.relatedIds);
  }

  @Post("products/:id/discounts")
  @UseGuards(VendorGuard)
  async saveDiscounts(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({
        discounts: z
          .array(
            z.object({
              id: z.coerce.number().int().positive().optional(),
              quantity: z.coerce.number().int().min(0).max(1_000_000),
              price: z.coerce.number().min(0).max(1_000_000),
              dateStart: z.string().max(20).default(""),
              dateEnd: z.string().max(20).default(""),
            }),
          )
          .max(50)
          .default([]),
        removedIds: z.array(z.coerce.number().int().positive()).max(50).default([]),
      }),
      body,
    );
    return setSellerProductDiscounts(sellerId, num(id) ?? 0, input.discounts, input.removedIds);
  }

  @Post("products/:id/specials")
  @UseGuards(VendorGuard)
  async saveSpecials(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = parseWith(
      z.object({
        specials: z
          .array(
            z.object({
              id: z.coerce.number().int().positive().optional(),
              price: z.coerce.number().min(0).max(1_000_000),
              dateStart: z.string().max(20).default(""),
              dateEnd: z.string().max(20).default(""),
            }),
          )
          .max(50)
          .default([]),
        removedIds: z.array(z.coerce.number().int().positive()).max(50).default([]),
      }),
      body,
    );
    return setSellerProductSpecials(sellerId, num(id) ?? 0, input.specials, input.removedIds);
  }

  @Get("orders")
  @UseGuards(VendorGuard)
  async orders(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listSellerOrders(sellerId, {
      languageId: resolved.id,
      page: num(query.page),
      perPage: num(query.perPage),
      statusId: num(query.status),
      adminStatusId: num(query.adminStatus),
      from: str(query.from),
      to: str(query.to),
    });
  }

  @Get("payments")
  @UseGuards(VendorGuard)
  payments(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    return listSellerPayments(sellerId, {
      from: str(query.from),
      to: str(query.to),
      page: num(query.page),
      perPage: num(query.perPage),
    });
  }

  @Get("commissions")
  @UseGuards(VendorGuard)
  async commissions(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listSellerCommissions(sellerId, {
      languageId: resolved.id,
      page: num(query.page),
      perPage: num(query.perPage),
      from: str(query.from),
      to: str(query.to),
    });
  }

  /** The shop's own catalog pieces. */
  @Get("attributes")
  @UseGuards(VendorGuard)
  async attributes(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerAttributes, sellerAttributeFormOptions } = await import("../queries/seller-panel");
    const [items, form] = await Promise.all([
      listSellerAttributes(sellerId, resolved.id),
      sellerAttributeFormOptions(sellerId, resolved.id),
    ]);
    return { items, groups: form.groups, languages: form.languages };
  }

  @Post("attributes")
  @UseGuards(VendorGuard)
  async createAttribute(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة الصفات مقفولة مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        groupId: z.coerce.number().int().min(0),
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(64) }))
          .max(10)
          .default([]),
      }),
      body,
    );
    const { createSellerAttribute } = await import("../queries/seller-panel");
    return { attributeId: await createSellerAttribute(sellerId, input) };
  }

  @Post("attributes/:id")
  @UseGuards(VendorGuard)
  async updateAttribute(@CurrentSeller() sellerId: number, @Param("id") id: string, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "تعديل الصفات مقفول مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        groupId: z.coerce.number().int().min(0),
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(64) }))
          .max(10)
          .default([]),
      }),
      body,
    );
    const { updateSellerAttribute } = await import("../queries/seller-panel");
    return { ok: await updateSellerAttribute(sellerId, num(id) ?? 0, input) };
  }

  @Delete("attributes/:id")
  @UseGuards(VendorGuard)
  async deleteAttribute(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الصفات مقفول مؤقتًا في البيئة دي.");
    const { deleteSellerAttribute } = await import("../queries/seller-panel");
    return { ok: await deleteSellerAttribute(sellerId, num(id) ?? 0) };
  }

  @Post("attribute-groups")
  @UseGuards(VendorGuard)
  async createAttributeGroup(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة الأنواع مقفولة مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(64) }))
          .max(10)
          .default([]),
      }),
      body,
    );
    const { createSellerAttributeGroup } = await import("../queries/seller-panel");
    return { attributeGroupId: await createSellerAttributeGroup(sellerId, input) };
  }

  @Post("attribute-groups/:id")
  @UseGuards(VendorGuard)
  async updateAttributeGroup(@CurrentSeller() sellerId: number, @Param("id") id: string, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "تعديل الأنواع مقفول مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(64) }))
          .max(10)
          .default([]),
      }),
      body,
    );
    const { updateSellerAttributeGroup } = await import("../queries/seller-panel");
    return { ok: await updateSellerAttributeGroup(sellerId, num(id) ?? 0, input) };
  }

  @Delete("attribute-groups/:id")
  @UseGuards(VendorGuard)
  async deleteAttributeGroup(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الأنواع مقفول مؤقتًا في البيئة دي.");
    const { deleteSellerAttributeGroup } = await import("../queries/seller-panel");
    return { ok: await deleteSellerAttributeGroup(sellerId, num(id) ?? 0) };
  }

  @Get("attribute-groups")
  @UseGuards(VendorGuard)
  async attributeGroups(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerAttributeGroups } = await import("../queries/seller-panel");
    return { items: await listSellerAttributeGroups(sellerId, resolved.id) };
  }

  @Get("options")
  @UseGuards(VendorGuard)
  async optionList(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerOptions, sellerAttributeFormOptions, SELLER_OPTION_TYPES } = await import(
      "../queries/seller-panel"
    );
    const [items, form] = await Promise.all([
      listSellerOptions(sellerId, resolved.id),
      sellerAttributeFormOptions(sellerId, resolved.id),
    ]);
    return { items, languages: form.languages, types: [...SELLER_OPTION_TYPES] };
  }

  @Post("options")
  @UseGuards(VendorGuard)
  async createOption(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة الخيارات مقفولة مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        type: z.string().trim().max(32).default("select"),
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(128) }))
          .max(10)
          .default([]),
        values: z
          .array(
            z.object({
              id: z.coerce.number().int().min(0).default(0),
              image: z.string().trim().max(255).default(""),
              sortOrder: z.coerce.number().int().default(0),
              names: z
                .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(128) }))
                .max(10)
                .default([]),
            }),
          )
          .max(60)
          .default([]),
      }),
      body,
    );
    const { createSellerOption } = await import("../queries/seller-panel");
    return { optionId: await createSellerOption(sellerId, input) };
  }

  @Post("options/:id")
  @UseGuards(VendorGuard)
  async updateOption(@CurrentSeller() sellerId: number, @Param("id") id: string, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "تعديل الخيارات مقفول مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        type: z.string().trim().max(32).default("select"),
        sortOrder: z.coerce.number().int().default(0),
        names: z
          .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(128) }))
          .max(10)
          .default([]),
        values: z
          .array(
            z.object({
              id: z.coerce.number().int().min(0).default(0),
              image: z.string().trim().max(255).default(""),
              sortOrder: z.coerce.number().int().default(0),
              names: z
                .array(z.object({ languageId: z.coerce.number().int(), name: z.string().trim().max(128) }))
                .max(10)
                .default([]),
            }),
          )
          .max(60)
          .default([]),
      }),
      body,
    );
    const { updateSellerOption } = await import("../queries/seller-panel");
    return { ok: await updateSellerOption(sellerId, num(id) ?? 0, input) };
  }

  @Delete("options/:id")
  @UseGuards(VendorGuard)
  async deleteOption(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الخيارات مقفول مؤقتًا في البيئة دي.");
    const { deleteSellerOption } = await import("../queries/seller-panel");
    return { ok: await deleteSellerOption(sellerId, num(id) ?? 0) };
  }

  @Get("downloads")
  @UseGuards(VendorGuard)
  async downloads(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerDownloads } = await import("../queries/seller-panel");
    return { items: await listSellerDownloads(sellerId, resolved.id) };
  }

  /** إدارة التنزيلات: add a file to this shop, the old downloads/add. */
  @Post("downloads")
  @UseGuards(VendorGuard)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 20 * 1024 * 1024 } }))
  async createDownload(
    @CurrentSeller() sellerId: number,
    @Body() body: Record<string, string | undefined>,
    @UploadedFile() file: { originalname?: string; mimetype: string; size: number; buffer: Buffer } | undefined,
  ) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة ملف مقفولة مؤقتًا في البيئة دي.");
    const { createSellerDownload } = await import("../queries/seller-panel");
    const mask = String(body.mask ?? "").trim() || String(file?.originalname ?? "");
    return createSellerDownload(sellerId, {
      file,
      nameAr: String(body.nameAr ?? ""),
      nameEn: String(body.nameEn ?? ""),
      mask,
    });
  }

  /** إدارة التنزيلات: one of this shop's files, for the edit form. */
  @Get("downloads/:id")
  @UseGuards(VendorGuard)
  async download(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    const { getSellerDownload } = await import("../queries/seller-panel");
    return getSellerDownload(sellerId, num(id) ?? 0);
  }

  /** إدارة التنزيلات: save an edited file, the old downloads/edit. A new upload replaces the stored file. */
  @Post("downloads/:id")
  @UseGuards(VendorGuard)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 20 * 1024 * 1024 } }))
  async updateDownload(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Body() body: Record<string, string | undefined>,
    @UploadedFile() file: { originalname?: string; mimetype: string; size: number; buffer: Buffer } | undefined,
  ) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "تعديل ملف مقفول مؤقتًا في البيئة دي.");
    const { updateSellerDownload } = await import("../queries/seller-panel");
    return updateSellerDownload(sellerId, num(id) ?? 0, {
      file: file && file.size > 0 ? file : undefined,
      nameAr: String(body.nameAr ?? ""),
      nameEn: String(body.nameEn ?? ""),
      mask: String(body.mask ?? ""),
    });
  }

  /** إدارة التنزيلات: remove one of this shop's files. */
  @Post("downloads/:id/delete")
  @UseGuards(VendorGuard)
  async deleteDownload(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف ملف مقفول مؤقتًا في البيئة دي.");
    const { deleteSellerDownload } = await import("../queries/seller-panel");
    return deleteSellerDownload(sellerId, num(id) ?? 0);
  }

  /** The shop's blog posts. */
  @Get("blog")
  @UseGuards(VendorGuard)
  async blog(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerBlogPosts } = await import("../queries/seller-panel");
    return { items: await listSellerBlogPosts(sellerId, resolved.id) };
  }

  /** The comments customers left on those posts. */
  @Get("blog-comments")
  @UseGuards(VendorGuard)
  async blogComments(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerBlogComments } = await import("../queries/seller-panel");
    return { items: await listSellerBlogComments(sellerId, resolved.id) };
  }

  /** The subscription plans on offer and the one this shop is on. */
  @Get("plans")
  @UseGuards(VendorGuard)
  async plans(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerPlans } = await import("../queries/seller-panel");
    return { items: await listSellerPlans(sellerId, resolved.id) };
  }

  /** The subscription invoices issued to this shop. */
  @Get("plan-invoices")
  @UseGuards(VendorGuard)
  async planInvoices(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerPlanInvoices } = await import("../queries/seller-panel");
    return { items: await listSellerPlanInvoices(sellerId, resolved.id) };
  }

  /** The seller's own coupons, in the old panel's columns. */
  @Get("coupons")
  @UseGuards(VendorGuard)
  async coupons(@CurrentSeller() sellerId: number) {
    const { listSellerCoupons } = await import("../queries/seller-panel");
    return { items: await listSellerCoupons(sellerId) };
  }

  /** The coupon form's two pickers: the seller's products and allowed categories. */
  @Get("coupons/options")
  @UseGuards(VendorGuard)
  async couponOptions(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { sellerCouponOptions } = await import("../queries/seller-panel");
    return sellerCouponOptions(sellerId, resolved.id);
  }

  /** A new coupon for this shop. */
  @Post("coupons")
  @UseGuards(VendorGuard)
  async createCoupon(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة الكوبون مقفولة مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(128),
        code: z.string().trim().min(1).max(20),
        type: z.enum(["F", "P"]),
        discount: z.number().min(0),
        total: z.number().min(0),
        logged: z.boolean(),
        shipping: z.boolean(),
        dateStart: z.string().trim().max(10).optional(),
        dateEnd: z.string().trim().max(10).optional(),
        usesTotal: z.number().int().min(0),
        usesCustomer: z.number().int().min(0),
        status: z.boolean(),
        productIds: z.array(z.number().int()).default([]),
        categoryIds: z.array(z.number().int()).default([]),
      }),
      body,
    );
    const { createSellerCoupon } = await import("../queries/seller-panel");
    return { couponId: await createSellerCoupon(sellerId, input) };
  }

  /** Delete one of the shop's own coupons. */
  @Delete("coupons/:id")
  @UseGuards(VendorGuard)
  async deleteCoupon(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الكوبون مقفول مؤقتًا في البيئة دي.");
    const couponId = num(id);
    if (couponId === undefined) throw apiError(404, "not_found", "الكوبون مش موجود.");
    const { deleteSellerCoupon } = await import("../queries/seller-panel");
    const removed = await deleteSellerCoupon(sellerId, couponId);
    if (!removed) throw apiError(404, "not_found", "الكوبون مش موجود.");
    return { ok: true };
  }

  /** The shop's products, for the bulk screen's export. */
  @Get("bulk/export")
  @UseGuards(VendorGuard)
  async bulkExport(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerProductsForExport } = await import("../queries/seller-panel");
    return { rows: await listSellerProductsForExport(sellerId, resolved.id) };
  }

  /** تحميل المنتج بالجملة: the rows of an uploaded file become products. */
  @Post("bulk/import")
  @UseGuards(VendorGuard)
  async bulkImport(@CurrentSeller() sellerId: number, @Body() body: unknown, @Query() query: Record<string, string>) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "الاستيراد مقفول مؤقتًا في البيئة دي.");
    const input = parseWith(
      z.object({
        rows: z
          .array(
            z.object({
              name: z.string().max(255),
              model: z.string().max(64),
              sku: z.string().max(64).optional(),
              price: z.number(),
              quantity: z.number().int(),
              description: z.string().max(4000).optional(),
            }),
          )
          .min(1)
          .max(500),
        matchBy: z.enum(["model", "sku"]).default("model"),
        skipExisting: z.boolean().default(true),
      }),
      body,
    );
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { bulkImportSellerProducts } = await import("../queries/seller-panel");
    return bulkImportSellerProducts(sellerId, input.rows, resolved.id, input.matchBy, input.skipExisting);
  }

  /** قم بإزالة البائع: the seller closes their own shop. */
  @Post("store/remove")
  @UseGuards(VendorGuard)
  async removeStore(@CurrentSeller() sellerId: number) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إزالة المتجر مقفولة مؤقتًا في البيئة دي.");
    const { removeSellerStore } = await import("../queries/seller-panel");
    const removed = await removeSellerStore(sellerId);
    if (!removed) throw apiError(404, "not_found", "مفيش متجر شغّال على الحساب ده.");
    return { ok: true };
  }

  /** The shop's returns, with the old screen's six filters. */
  @Get("returns")
  @UseGuards(VendorGuard)
  async returns(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerReturns, sellerReturnStatuses } = await import("../queries/seller-panel");
    const [items, statuses] = await Promise.all([
      listSellerReturns(
        sellerId,
        {
          returnId: num(query.returnId),
          orderId: num(query.orderId),
          product: str(query.product),
          statusId: num(query.statusId),
          dateAdded: str(query.dateAdded),
          dateModified: str(query.dateModified),
        },
        resolved.id,
      ),
      sellerReturnStatuses(resolved.id),
    ]);
    return { items, statuses };
  }

  /** الاشتراكات: the plans this shop has subscribed to. */
  @Get("subscriptions")
  @UseGuards(VendorGuard)
  async subscriptions(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { listSellerSubscriptions } = await import("../queries/seller-panel");
    return { items: await listSellerSubscriptions(sellerId, resolved.id) };
  }

  /** The commission invoices cut against this shop. */
  @Get("commission-invoices")
  @UseGuards(VendorGuard)
  async commissionInvoices(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const { listSellerCommissionInvoices } = await import("../queries/seller-panel");
    return { items: await listSellerCommissionInvoices(sellerId, { from: str(query.from), to: str(query.to) }) };
  }

  /** One commission invoice, with the sales it covers. */
  @Get("commission-invoices/:id")
  @UseGuards(VendorGuard)
  async commissionInvoice(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Query() query: Record<string, string>,
  ) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { getSellerCommissionInvoice } = await import("../queries/seller-panel");
    const detail = await getSellerCommissionInvoice(sellerId, num(id) ?? 0, resolved.id);
    if (!detail) throw apiError(404, "not_found", "الفاتورة مش موجودة على متجرك.");
    return detail;
  }

  /** The store's categories, for the product form's links tab. */
  @Get("categories")
  @UseGuards(VendorGuard)
  async categories(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const rows = await db.categoryDescription.findMany({
      where: { language_id: resolved.id },
      select: { category_id: true, name: true },
      orderBy: { name: "asc" },
    });
    return { items: rows.map((row) => ({ id: row.category_id, name: row.name })) };
  }

  /** The store's languages, for the forms that carry text per language. */
  @Get("languages")
  @UseGuards(VendorGuard)
  async languages() {
    const rows = await db.language.findMany({
      where: { status: true },
      select: { language_id: true, name: true },
      orderBy: { sort_order: "asc" },
    });
    return { items: rows.map((row) => ({ id: row.language_id, name: row.name })) };
  }

  /** One product of this shop, and its save. */
  @Get("products/:id")
  @UseGuards(VendorGuard)
  async product(@CurrentSeller() sellerId: number, @Param("id") id: string, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { getSellerProduct } = await import("../queries/vendors");
    const product = await getSellerProduct(sellerId, num(id) ?? 0, resolved.id);
    if (!product) throw apiError(404, "not_found", "المنتج مش موجود على متجرك.");
    return product;
  }

  @Post("products/:id")
  @UseGuards(VendorGuard)
  async saveProduct(
    @CurrentSeller() sellerId: number,
    @Param("id") id: string,
    @Query() query: Record<string, string>,
    @Body() body: Record<string, unknown>,
  ) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حفظ المنتج مقفول مؤقتًا في البيئة دي.");
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { updateSellerProduct } = await import("../queries/vendors");
    const number = (key: string, fallback = 0) => {
      const value = Number(body?.[key]);
      return Number.isFinite(value) ? value : fallback;
    };
    const text = (key: string) => String(body?.[key] ?? "");
    await updateSellerProduct(
      sellerId,
      num(id) ?? 0,
      {
        productId: num(id) ?? 0,
        name: text("name"),
        description: text("description"),
        tag: text("tag"),
        metaTitle: text("metaTitle"),
        metaDescription: text("metaDescription"),
        metaKeyword: text("metaKeyword"),
        model: text("model"),
        sku: text("sku"),
        location: text("location"),
        price: number("price"),
        quantity: number("quantity"),
        minimum: number("minimum", 1),
        points: number("points"),
        weight: number("weight"),
        length: number("length"),
        width: number("width"),
        height: number("height"),
        status: Boolean(body?.status),
        subtract: Boolean(body?.subtract),
        image: text("image") || null,
        dateAvailable: text("dateAvailable"),
        categoryIds: Array.isArray(body?.categoryIds) ? (body?.categoryIds as unknown[]).map(Number).filter((value) => Number.isInteger(value) && value > 0) : [],
        manufacturerId: number("manufacturerId"),
      },
      resolved.id,
    );
    return { ok: true };
  }

  /** One blog post of this shop, and its save. */
  @Get("blog/:id")
  @UseGuards(VendorGuard)
  async blogPost(@CurrentSeller() sellerId: number, @Param("id") id: string) {
    const { getSellerBlogPost } = await import("../queries/seller-panel");
    const post = await getSellerBlogPost(sellerId, num(id) ?? 0);
    if (!post) throw apiError(404, "not_found", "المقال مش موجود على متجرك.");
    return post;
  }

  @Post("blog")
  @UseGuards(VendorGuard)
  async saveBlogPost(
    @CurrentSeller() sellerId: number,
    @Body()
    body: {
      id?: number;
      image?: string;
      sortOrder?: number;
      status?: boolean;
      descriptions?: { languageId: number; title?: string; description?: string; metaTitle?: string; metaKeyword?: string; metaDescription?: string; postTags?: string }[];
    },
  ) {
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حفظ المقال مقفول مؤقتًا في البيئة دي.");
    const { saveSellerBlogPost } = await import("../queries/seller-panel");
    const id = await saveSellerBlogPost(sellerId, {
      id: body?.id,
      image: String(body?.image ?? ""),
      sortOrder: Number(body?.sortOrder ?? 0) || 0,
      status: Boolean(body?.status),
      descriptions: (body?.descriptions ?? []).map((entry) => ({
        languageId: Number(entry.languageId),
        title: String(entry.title ?? ""),
        description: String(entry.description ?? ""),
        metaTitle: String(entry.metaTitle ?? ""),
        metaKeyword: String(entry.metaKeyword ?? ""),
        metaDescription: String(entry.metaDescription ?? ""),
        postTags: String(entry.postTags ?? ""),
      })),
    });
    return { ok: true, id };
  }

  /** What customers wrote about the shop. */
  @Get("reviews")
  @UseGuards(VendorGuard)
  async reviews(@CurrentSeller() sellerId: number) {
    const { listSellerReviews } = await import("../queries/seller-panel");
    return { items: await listSellerReviews(sellerId) };
  }

  /** The shop's inbox: customer enquiries and what the store's admin sent it. */
  @Get("enquiries")
  @UseGuards(VendorGuard)
  async enquiries(@CurrentSeller() sellerId: number) {
    const { listSellerEnquiries } = await import("../queries/seller-panel");
    return { items: await listSellerEnquiries(sellerId) };
  }

  /** The shop's own shipping rates per zone and weight band. */
  @Get("shipping")
  @UseGuards(VendorGuard)
  async shipping(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    void query;
    const { listSellerShipping } = await import("../queries/seller-panel");
    return { items: await listSellerShipping(sellerId) };
  }

  /** The seller's summary: four totals and the last five rows of each list. */
  @Get("summary")
  @UseGuards(VendorGuard)
  async summary(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const { getSellerSummary } = await import("../queries/vendors");
    return getSellerSummary(sellerId, resolved.id);
  }

  /** The seller's own account details, the four fields the old panel edits. */
  @Post("profile")
  @UseGuards(VendorGuard)
  async saveProfile(@CurrentSeller() sellerId: number, @Body() body: unknown) {
    if (!dbWritesEnabled()) {
      throw apiError(503, "writes_disabled", "تعديل البيانات مقفول مؤقتًا في البيئة دي.");
    }
    const input = parseWith(
      z.object({
        firstname: z.string().trim().min(1).max(32),
        lastname: z.string().trim().min(1).max(32),
        email: z.string().trim().email().max(96),
        telephone: z.string().trim().min(6).max(32),
      }),
      body,
    );
    const { saveSellerProfile } = await import("../queries/seller-panel");
    await saveSellerProfile(sellerId, input);
    return this.auth.me(sellerId);
  }

  @Get("me")
  @UseGuards(VendorGuard)
  me(@CurrentSeller() sellerId: number) {
    return this.auth.me(sellerId);
  }
}
