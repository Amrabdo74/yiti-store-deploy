import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { sendMail } from "../common/mail";
import { parseWith } from "../common/zod";
import { hashOcPassword, makeSalt, verifyOcPassword } from "../auth/password";
import { createAdminToken, readAdminToken } from "../auth/token";
import { LanguageService } from "../catalog/language.service";
import { readSettings, saveSettings as saveSettingsRows } from "./settings";
import { readMailSettings, saveMailSettings as saveMailSettingsRows } from "./mail-settings";
import { adminPermissions } from "./admin-permissions";
import { deleteOrder as deleteOrderRow, setOrderStatus } from "../queries/orders";
import {
  createCommissionInvoice,
  getAdminVendor,
  listAdminSellers,
  listAdminVendors,
  setVendorsStatus,
} from "../queries/vendors";
import {
  adminGroupOf,
  adminUsernameExists,
  countAdmins,
  deleteAdminUser,
  listAdminUsers,
  setAdminPassword,
  updateAdminUser,
  createAdmin,
  findAdminByUsername,
  getAdminById,
  getOrder,
  listOrders,
  listProducts,
  listCustomers,
  getCustomer,
  createProduct as createProductRow,
  deleteReview as deleteReviewRow,
  getProduct,
  listCategories,
  listReturnStatuses,
  listReturns,
  getDashboard,
  getUserGroup,
  getReview,
  listReviews,
  listUserGroups,
  returnStatusExists,
  setReturnStatus,
  saveUserGroupPermission,
  setReviewStatus,
  updateReview as updateReviewRow,
  listStatuses,
  orderExists,
  statusExists,
  updateOrder,
  updateProduct,
  deleteProducts,
} from "../queries/admin";

const setupSchema = z.object({
  username: z.string().trim().min(3).max(20),
  password: z.string().min(8).max(200),
  firstname: z.string().trim().min(2).max(32),
  lastname: z.string().trim().min(1).max(32),
  email: z.string().trim().max(96),
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(255),
  description: z.string().trim().max(20000).default(""),
  model: z.string().trim().max(64).default(""),
  sku: z.string().trim().max(64).default(""),
  price: z.number().min(0).max(1000000),
  quantity: z.number().int().min(0).max(1000000),
  status: z.boolean().default(true),
  categoryIds: z.array(z.number().int().positive()).max(20).default([]),
  /** 0 is the store's own «no brand» value, which is what the old form saves. */
  manufacturerId: z.number().int().min(0).max(999999999).default(0),
  /** 0 is «no tax class», as the old form's empty picker saves. */
  taxClassId: z.number().int().min(0).max(999999999).default(0),
});

const reviewSchema = z.object({
  author: z.string().trim().min(1).max(64),
  text: z.string().trim().min(1).max(3000),
  rating: z.number().int().min(1).max(5),
  status: z.boolean().default(false),
});

const userGroupSchema = z.object({
  access: z.array(z.string().trim().min(1).max(128)).max(400).default([]),
  modify: z.array(z.string().trim().min(1).max(128)).max(400).default([]),
});

const changeStatusSchema = z.object({
  statusId: z.number().int().positive(),
  comment: z.string().max(500).default(""),
  notify: z.boolean().default(false),
});

const editOrderSchema = z.object({
  email: z.string().trim().max(96).default(""),
  telephone: z.string().trim().max(32).default(""),
  paymentMethod: z.string().trim().max(128).default(""),
  shippingMethod: z.string().trim().max(128).default(""),
  comment: z.string().trim().max(1000).default(""),
});

const changeReturnStatusSchema = z.object({
  statusId: z.number().int().positive(),
  comment: z.string().trim().max(1000).default(""),
  notify: z.boolean().default(false),
});

const userSchema = z.object({
  username: z.string().trim().min(3).max(20),
  password: z.string().min(8).max(200),
  firstname: z.string().trim().min(1).max(32),
  lastname: z.string().trim().min(1).max(32),
  email: z.string().trim().email().max(96),
  /** The admin group the account belongs to; the store's administrator group when omitted. */
  userGroupId: z.number().int().positive().optional(),
});

const userUpdateSchema = z.object({
  firstname: z.string().trim().min(1).max(32).optional(),
  lastname: z.string().trim().min(1).max(32).optional(),
  email: z.string().trim().email().max(96).optional(),
  status: z.boolean().optional(),
  password: z.string().min(8).max(200).optional(),
  userGroupId: z.number().int().positive().optional(),
});

const loginSchema = z.object({
  // oc_user.username is 64 characters wide, and the store's own account uses
  // more than twenty: a shorter cap here locks the owner out of their dashboard.
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200),
});

/**
 * Admin sign-in and the first-run setup.
 *
 * The setup route exists only while oc_user holds no row, and that check runs
 * here on the server: hiding the screen is not what closes it. Passwords use the
 * old store's own hash, so the same account works in both panels.
 */
@Injectable()
export class AdminService {
  constructor(private readonly language: LanguageService) {}

  async state(token: string | undefined) {
    const admins = await countAdmins();
    const adminId = readAdminToken(token);
    const admin = adminId === null ? null : await getAdminById(adminId);
    // The routes this admin may open, so the sidebar can leave out the screens
    // its group cannot reach - the old admin hides them the same way. `null`
    // means the store's administrator group, which may open everything.
    let routes: string[] | null = null;
    if (adminId !== null) {
      const permissions = await adminPermissions(adminId);
      if (permissions && !permissions.isAdministrator) routes = [...permissions.access];
    }
    return {
      setupRequired: admins === 0,
      signedIn: admin !== null,
      admin: admin === null ? null : { id: admin.id, username: admin.username, firstname: admin.firstname },
      routes,
    };
  }

  async setup(body: unknown) {
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "إنشاء الحساب متوقف في البيئة دي.");
    }
    const input = parseWith(setupSchema, body);
    if ((await countAdmins()) > 0) {
      throw apiError(409, "setup_closed", "فيه حساب أدمن بالفعل. سجّل الدخول.");
    }

    const salt = makeSalt();
    const id = await createAdmin({
      username: input.username,
      passwordHash: hashOcPassword(input.password, salt),
      salt,
      firstname: input.firstname,
      lastname: input.lastname,
      email: input.email,
    });

    const token = createAdminToken(id);
    if (!token) throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر.");
    return { token, admin: { id, username: input.username, firstname: input.firstname } };
  }

  /** Every admin account, with the group each one belongs to. */
  async users(token: string | undefined) {
    await this.requireAdministrator(token);
    return { rows: await listAdminUsers() };
  }

  /** A new admin account, in the store's own administrator group. */
  async createUser(token: string | undefined, body: unknown) {
    await this.requireAdministrator(token);
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "إنشاء المستخدمين متوقف في البيئة دي.");
    const input = parseWith(userSchema, body);
    if (await adminUsernameExists(input.username)) {
      throw apiError(409, "username_taken", "اسم المستخدم ده مستخدم بالفعل.");
    }
    const salt = makeSalt();
    const id = await createAdmin({
      username: input.username,
      passwordHash: hashOcPassword(input.password, salt),
      salt,
      firstname: input.firstname,
      lastname: input.lastname,
      email: input.email,
      userGroupId: input.userGroupId,
    });
    return { id };
  }

  /** Edits an account, and its password when one is given. */
  async updateUser(token: string | undefined, adminId: number, body: unknown) {
    const actorId = await this.requireAdministrator(token);
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل المستخدمين متوقف في البيئة دي.");
    const input = parseWith(userUpdateSchema, body);
    if (input.status === false && adminId === actorId) {
      throw apiError(400, "self_disable", "مش ممكن توقف حسابك إنت.");
    }
    await updateAdminUser(adminId, input);
    if (input.password) {
      const salt = makeSalt();
      await setAdminPassword(adminId, hashOcPassword(input.password, salt), salt);
    }
    return { ok: true };
  }

  /** Removes an account; the last administrator cannot be removed. */
  async deleteUser(token: string | undefined, adminId: number) {
    const actorId = await this.requireAdministrator(token);
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "حذف المستخدمين متوقف في البيئة دي.");
    if (adminId === actorId) throw apiError(400, "self_delete", "مش ممكن تحذف حسابك إنت.");
    const rows = await listAdminUsers();
    const target = rows.find((row) => row.id === adminId);
    if (!target) throw apiError(404, "not_found", "المستخدم مش موجود.");
    const administrators = rows.filter((row) => row.groupId === target.groupId && row.status);
    if (target.groupId === Math.min(...rows.map((row) => row.groupId)) && administrators.length <= 1) {
      throw apiError(400, "last_admin", "لازم يفضل مدير نظام واحد على الأقل.");
    }
    await deleteAdminUser(adminId);
    return { ok: true };
  }

  /** Only the full administrator group may manage accounts. */
  /** The store's outgoing mail setup, without the password. */
  async mailSettings(token: string | undefined) {
    await this.requireAdmin(token);
    return readMailSettings();
  }

  /** Writes the mail setup, keeping the stored password when the box is left empty. */
  async saveMailSettings(token: string | undefined, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل الإعدادات متوقف في البيئة دي.");
    }
    return saveMailSettingsRows(body);
  }

  /** One test message, so the store's own settings can be tried once. */
  async testMail(token: string | undefined, body: unknown) {
    await this.requireAdmin(token);
    const input = parseWith(z.object({ to: z.string().trim().email().max(96) }), body);
    return sendMail({
      to: input.to,
      subject: "اختبار الإرسال من متجر يتي",
      text: "لو وصلتك الرسالة دي، إعدادات الإرسال في المتجر شغالة.",
    });
  }

  async requireAdministrator(token: string | undefined) {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const group = await adminGroupOf(adminId);
    if (!group) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!group.isAdministrator) throw apiError(403, "forbidden", "التعديل ده لمدير النظام بس.");
    return adminId;
  }

  async login(body: unknown) {
    const input = parseWith(loginSchema, body);
    const admin = await findAdminByUsername(input.username);
    // Same answer for an unknown username and a wrong password.
    if (!admin || !admin.status || !verifyOcPassword(input.password, admin.password, admin.salt)) {
      throw apiError(401, "bad_credentials", "اسم المستخدم أو كلمة المرور غلط.");
    }
    const token = createAdminToken(admin.id);
    if (!token) throw apiError(503, "no-secret", "إعدادات الجلسة مش مكتملة على السيرفر.");
    return { token, admin: { id: admin.id, username: admin.username, firstname: admin.firstname } };
  }

  async orders(
    token: string | undefined,
    query: {
      q?: string;
      page?: string;
      status?: string;
      payment?: string;
      from?: string;
      to?: string;
      modifiedFrom?: string;
      modifiedTo?: string;
      total?: string;
    },
  ) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const page = Number(query.page ?? "1");
    const status = query.status === undefined || query.status === "" ? undefined : Number(query.status);
    return listOrders({
      languageId: language.id,
      query: query.q,
      page: Number.isFinite(page) ? page : 1,
      statusId: status !== undefined && Number.isInteger(status) ? status : undefined,
      // Any method the store records, not just the two the first build knew.
      paymentCode: query.payment?.trim() || undefined,
      from: query.from,
      to: query.to,
      modifiedFrom: query.modifiedFrom,
      modifiedTo: query.modifiedTo,
      total: query.total?.trim() ? Number(query.total) : undefined,
    });
  }

  /** The admin groups and the routes each one may open or change. */
  async userGroups(token: string | undefined) {
    await this.requireAdmin(token);
    return listUserGroups();
  }

  async userGroup(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    const group = await getUserGroup(id);
    if (!group) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    return group;
  }

  async saveUserGroup(token: string | undefined, id: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل الصلاحيات متوقف في البيئة دي.");
    }
    const input = parseWith(userGroupSchema, body);
    const saved = await saveUserGroupPermission({ id, access: input.access, modify: input.modify });
    if (!saved) throw apiError(404, "not_found", "المجموعة مش موجودة.");
    return { ok: true, id, access: input.access.length, modify: input.modify.length };
  }

  /** Everything the dashboard shows, read once. */
  async dashboard(token: string | undefined, range?: string) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const days = range === "day" ? 1 : range === "week" ? 7 : range === "year" ? 365 : 30;
    return getDashboard(language.id, days);
  }

  async order(token: string | undefined, orderId: number) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const order = await getOrder(orderId, language.id);
    if (!order) throw apiError(404, "not_found", "الطلب مش موجود.");
    return order;
  }

  async statuses(token: string | undefined) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    return listStatuses(language.id);
  }

  /**
   * Moves an order to another status. The status id has to name a row in the
   * store's own table, so a mistyped id cannot write a status nobody defined,
   * and the change goes through setOrderStatus, which records the history row
   * and gives the stock back when the order is cancelled.
   */
  async changeStatus(token: string | undefined, orderId: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تغيير الطلبات متوقف في البيئة دي.");
    }
    const input = parseWith(changeStatusSchema, body);
    const language = await this.language.resolve();
    if (!(await statusExists(input.statusId, language.id))) {
      throw apiError(400, "unknown_status", "الحالة المطلوبة مش معرّفة في المتجر.");
    }
    if (!(await orderExists(orderId))) {
      throw apiError(404, "not_found", "الطلب مش موجود.");
    }
    await setOrderStatus(orderId, input.statusId, input.comment.trim(), input.notify);
    return { ok: true, orderId, statusId: input.statusId };
  }

  async products(token: string | undefined, query: { q?: string; page?: string }) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const page = Number(query.page ?? "1");
    return listProducts({
      languageId: language.id,
      query: query.q,
      page: Number.isFinite(page) ? page : 1,
    });
  }

  /**
   * Edits the contact and method fields of an order. It never touches the
   * customer's account, the products or the totals.
   */
  async editOrder(token: string | undefined, orderId: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل الطلبات متوقف في البيئة دي.");
    }
    const input = parseWith(editOrderSchema, body);
    const updated = await updateOrder(orderId, input);
    if (!updated) throw apiError(404, "not_found", "الطلب مش موجود.");
    return { ok: true, orderId };
  }

  /** Deletes one order. It takes the order's own rows and never a real customer. */
  async deleteOrder(token: string | undefined, orderId: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "حذف الطلبات متوقف في البيئة دي.");
    }
    const removed = await deleteOrderRow(orderId);
    if (!removed) throw apiError(404, "not_found", "الطلب مش موجود.");
    return { ok: true, orderId };
  }

  async returns(token: string | undefined) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    return listReturns({ languageId: language.id });
  }

  async returnStatuses(token: string | undefined) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    return listReturnStatuses(language.id);
  }

  async changeReturnStatus(token: string | undefined, returnId: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل المرتجعات متوقف في البيئة دي.");
    }
    const input = parseWith(changeReturnStatusSchema, body);
    const language = await this.language.resolve();
    if (!(await returnStatusExists(input.statusId, language.id))) {
      throw apiError(400, "unknown_status", "حالة الإرجاع مش معرّفة في المتجر.");
    }
    const updated = await setReturnStatus({
      returnId,
      statusId: input.statusId,
      comment: input.comment,
      notify: input.notify,
    });
    if (!updated) throw apiError(404, "not_found", "طلب الإرجاع مش موجود.");
    return { ok: true, returnId, statusId: input.statusId };
  }

  async reviews(token: string | undefined, pendingOnly: boolean) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    return listReviews({ languageId: language.id, pendingOnly });
  }

  async approveReview(token: string | undefined, reviewId: number, approved: boolean) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل التقييمات متوقف في البيئة دي.");
    }
    if (!(await setReviewStatus(reviewId, approved))) {
      throw apiError(404, "not_found", "التقييم مش موجود.");
    }
    return { ok: true, reviewId, approved };
  }

  /** One review, for its editor. */
  async review(token: string | undefined, reviewId: number) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const review = await getReview(reviewId, language.id);
    if (!review) throw apiError(404, "not_found", "التقييم مش موجود.");
    return review;
  }

  /** The review editor's save: the same four fields the old admin edits. */
  async updateReview(token: string | undefined, reviewId: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل التقييمات متوقف في البيئة دي.");
    }
    const input = parseWith(reviewSchema, body);
    const updated = await updateReviewRow({ reviewId, ...input });
    if (!updated) throw apiError(404, "not_found", "التقييم مش موجود.");
    return { ok: true, reviewId };
  }

  async deleteReview(token: string | undefined, reviewId: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "حذف التقييمات متوقف في البيئة دي.");
    }
    if (!(await deleteReviewRow(reviewId))) {
      throw apiError(404, "not_found", "التقييم مش موجود.");
    }
    return { ok: true, reviewId };
  }

  /** Creates a product. Only the fields the form owns are written. */
  async createProduct(token: string | undefined, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "إضافة المنتجات متوقفة في البيئة دي.");
    }
    const input = parseWith(productSchema, body);
    const language = await this.language.resolve();
    const productId = await createProductRow(input, language.id);
    return { productId };
  }

  /** Deletes products and their child rows, the old list's حذف button. */
  async deleteProducts(token: string | undefined, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "حذف المنتجات متوقف في البيئة دي.");
    }
    const input = parseWith(z.object({ ids: z.array(z.number().int().positive()).min(1).max(50) }), body);
    const removed = await deleteProducts(input.ids);
    return { removed };
  }

  /** Edits a product's own fields; nothing else in the catalogue is touched. */
  async editProduct(token: string | undefined, productId: number, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل المنتجات متوقف في البيئة دي.");
    }
    const input = parseWith(productSchema, body);
    const language = await this.language.resolve();
    const updated = await updateProduct(productId, input, language.id);
    if (!updated) throw apiError(404, "not_found", "المنتج مش موجود.");
    return { ok: true, productId };
  }

  async product(token: string | undefined, productId: number) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const product = await getProduct(productId, language.id);
    if (!product) throw apiError(404, "not_found", "المنتج مش موجود.");
    return product;
  }

  async customers(token: string | undefined, query: { q?: string; page?: string }) {
    await this.requireAdmin(token);
    const page = Number(query.page ?? "1");
    const language = await this.language.resolve();
    return listCustomers({ languageId: language.id, query: query.q, page: Number.isFinite(page) ? page : 1 });
  }

  async customer(token: string | undefined, customerId: number) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    const customer = await getCustomer(customerId, language.id);
    if (!customer) throw apiError(404, "not_found", "العميل مش موجود.");
    return customer;
  }

  async settings(token: string | undefined) {
    await this.requireAdmin(token);
    return readSettings();
  }

  async saveSettings(token: string | undefined, body: unknown) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "تعديل الإعدادات متوقف في البيئة دي.");
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw apiError(400, "invalid_request", "البيانات المرسلة مش صحيحة.");
    }
    const language = await this.language.resolve();
    const group = typeof (body as Record<string, unknown>).group === "string"
      ? String((body as Record<string, unknown>).group)
      : undefined;
    await saveSettingsRows(body as Record<string, unknown>, language.id, group);
    return readSettings();
  }

  async categories(token: string | undefined) {
    await this.requireAdmin(token);
    const language = await this.language.resolve();
    return listCategories(language.id);
  }

  /** The seller list: every shop, with its product and order counts. */
  async vendors(token: string | undefined, query: { q?: string; published?: string; page?: string }) {
    await this.requireAdmin(token);
    const page = Number(query.page ?? "1");
    return listAdminVendors({
      q: query.q,
      published:
        query.published === "1" ? true : query.published === "0" ? false : undefined,
      page: Number.isFinite(page) ? page : 1,
    });
  }

  /** العمولات: the store's cut on every seller order line. */
  async commissions(
    token: string | undefined,
    query: { storeId?: string; from?: string; to?: string; languageId?: string },
  ) {
    await this.requireAdmin(token);
    const { listAdminCommissions } = await import("../queries/vendors");
    const storeId = query.storeId ? Number(query.storeId) : undefined;
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return {
      items: await listAdminCommissions({
        storeId: Number.isFinite(storeId) ? storeId : undefined,
        from: query.from,
        to: query.to,
        languageId: Number.isFinite(languageId) ? languageId : 1,
      }),
    };
  }

  /** خطط الاشتراك, the plans a seller can subscribe to. */
  async plans(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const { listAdminPlans } = await import("../queries/vendors");
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return { items: await listAdminPlans(Number.isFinite(languageId) ? languageId : 1) };
  }

  /** العمولات: turn the selected commission rows into commission invoices. */
  async generateCommissionInvoices(token: string | undefined, ids: number[]) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إنشاء الفاتورة مقفول مؤقتًا في البيئة دي.");
    const { generateCommissionInvoices } = await import("../queries/vendors");
    return generateCommissionInvoices(ids);
  }

  /**
   * تحميل المنتجات بالجملة: the export half. The old screen prints a sheet of the
   * chosen seller's products, which is also the shape its import reads back.
   */
  async bulkExport(token: string | undefined, body: { sellerId?: number; languageId?: number }) {
    await this.requireAdmin(token);
    const sellerId = Number(body.sellerId ?? 0);
    if (!sellerId) throw apiError(400, "seller_required", "اختر البائع");
    const languageId = Number(body.languageId ?? 0) || 1;
    const { exportSellerProducts } = await import("../queries/vendors");
    const rows = await exportSellerProducts(sellerId, languageId);
    const header = ["product_id", "name", "model", "sku", "price", "quantity", "status"];
    const cell = (value: string | number | boolean) => {
      const text = typeof value === "boolean" ? (value ? "1" : "0") : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [header.join(",")];
    for (const row of rows) {
      lines.push([row.productId, row.name, row.model, row.sku, row.price, row.quantity, row.status].map(cell).join(","));
    }
    return { filename: `seller-${sellerId}-products.csv`, csv: lines.join("\n"), count: rows.length };
  }

  /**
   * تحميل المنتجات بالجملة: the import half. Every row becomes a product owned by
   * the chosen seller and waiting for approval, the way the old sheet writes one.
   */
  async bulkImport(
    token: string | undefined,
    body: { sellerId?: number; languageId?: number; csv?: string },
  ) {
    await this.requireAdmin(token);
    const sellerId = Number(body.sellerId ?? 0);
    if (!sellerId) throw apiError(400, "seller_required", "اختر البائع");
    const languageId = Number(body.languageId ?? 0) || 1;
    const csv = String(body.csv ?? "");
    if (!csv.trim()) throw apiError(400, "file_required", "اختر ملف");

    const { createSellerProduct } = await import("../queries/vendors");
    const lines = csv.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) throw apiError(400, "file_empty", "الملف فاضي");

    const split = (line: string) => {
      const out: string[] = [];
      let current = "";
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (quoted) {
          if (ch === '"' && line[i + 1] === '"') { current += '"'; i += 1; }
          else if (ch === '"') quoted = false;
          else current += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") { out.push(current); current = ""; }
        else current += ch;
      }
      out.push(current);
      return out.map((value) => value.trim());
    };

    const header = split(lines[0]).map((name) => name.toLowerCase());
    const column = (names: string[]) => {
      for (const name of names) {
        const at = header.indexOf(name);
        if (at >= 0) return at;
      }
      return -1;
    };
    const at = {
      name: column(["name", "الاسم", "اسم المنتج"]),
      model: column(["model", "الموديل"]),
      sku: column(["sku"]),
      price: column(["price", "السعر"]),
      quantity: column(["quantity", "الكمية"]),
    };
    if (at.name < 0) throw apiError(400, "name_column_required", "الملف لازم يكون فيه عمود name");

    let created = 0;
    const errors: string[] = [];
    for (let index = 1; index < lines.length; index += 1) {
      const cells = split(lines[index]);
      const name = at.name >= 0 ? cells[at.name] ?? "" : "";
      if (!name) {
        errors.push(`سطر ${index + 1}: مفيش اسم`);
        continue;
      }
      try {
        await createSellerProduct(
          sellerId,
          {
            name,
            description: "",
            model: at.model >= 0 ? cells[at.model] ?? "" : "",
            sku: at.sku >= 0 ? cells[at.sku] ?? "" : "",
            price: at.price >= 0 ? Number(cells[at.price] ?? 0) || 0 : 0,
            quantity: at.quantity >= 0 ? Math.trunc(Number(cells[at.quantity] ?? 0)) || 0 : 0,
            categoryIds: [],
          },
          languageId,
        );
        created += 1;
      } catch {
        errors.push(`سطر ${index + 1}: ${name}`);
      }
    }
    return { created, failed: errors.length, errors: errors.slice(0, 20) };
  }

  /** تحديث قاعدة البيانات: the migrations the database has run. */
  async migrations(token: string | undefined) {
    await this.requireAdmin(token);
    const { listMigrations } = await import("../queries/db-update");
    return { rows: await listMigrations() };
  }

  /** نسخة احتياطية: the tables the screen lists with their row counts. */
  async backupTables(token: string | undefined) {
    await this.requireAdmin(token);
    const { listBackupTables } = await import("../queries/backup");
    return { tables: await listBackupTables() };
  }

  /**
   * نسخة احتياطية: a complete dump of the ticked tables, streamed.
   *
   * A table that cannot be read fails the export before anything is written, so a
   * download that finishes is a download that is whole.
   */
  async backupDownload(token: string | undefined, rawTables: string) {
    await this.requireAdmin(token);
    const { checkTablesReadable, dumpStream } = await import("../queries/backup");
    const tables = rawTables
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    if (tables.length === 0) throw apiError(400, "no_tables", "اختر جدول واحد على الأقل");
    let readable: string[];
    try {
      readable = await checkTablesReadable(tables);
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : String(failure);
      throw apiError(409, "table_unreadable", `مش قادر أقرا الجدول ${reason}. النسخة مش هتتنزل ناقصة.`);
    }
    if (readable.length === 0) throw apiError(400, "no_tables", "اختر جدول واحد على الأقل");
    return {
      tables: readable,
      stream: dumpStream(readable),
      filename: `backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.sql`,
    };
  }

  /** إعدادات WA Client: read the module's settings. */
  async waclientSettings(token: string | undefined) {
    await this.requireAdmin(token);
    const { getWaclientSettings } = await import("../queries/waclient-settings");
    return await getWaclientSettings();
  }

  /** إعدادات WA Client: save them. Saving does not connect a gateway by itself. */
  async saveWaclientSettings(
    token: string | undefined,
    body: { status?: boolean; token?: string; instance?: string; countryCode?: string; delay?: string; delayMessages?: string },
  ) {
    await this.requireAdmin(token);
    const { saveWaclientSettings } = await import("../queries/waclient-settings");
    await saveWaclientSettings({
      status: Boolean(body.status),
      token: String(body.token ?? "").trim(),
      instance: String(body.instance ?? "").trim(),
      countryCode: String(body.countryCode ?? "").trim(),
      delay: String(body.delay ?? "").trim(),
      delayMessages: String(body.delayMessages ?? "").trim(),
    });
    return { saved: true };
  }

  /** إحصائيات: the stored counters. */
  async statistics(token: string | undefined) {
    await this.requireAdmin(token);
    const { listAdminStatistics } = await import("../queries/vendors");
    return { items: await listAdminStatistics() };
  }

  /** المتواجدون الآن: who is on the store right now. */
  async online(token: string | undefined, query: { ip?: string; customer?: string }) {
    await this.requireAdmin(token);
    const { listAdminOnline } = await import("../queries/vendors");
    return { items: await listAdminOnline(query) };
  }

  /** مناطق البائع (admin): the sellers' own shipping zones. */
  async vendorZones(token: string | undefined) {
    await this.requireAdmin(token);
    const { listAdminVendorZones } = await import("../queries/vendors");
    return { items: await listAdminVendorZones() };
  }

  /** بريد البائع: the mail templates the store sends sellers. */
  async vendorEmails(token: string | undefined) {
    await this.requireAdmin(token);
    const { listAdminVendorEmails } = await import("../queries/vendors");
    return { items: await listAdminVendorEmails() };
  }

  /** الحقول المخصصة للبائع: the custom fields and where each one sits. */
  async vendorCustomFields(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const languageId = query.languageId ? Number(query.languageId) : 1;
    const resolved = Number.isFinite(languageId) ? languageId : 1;
    const { listAdminVendorCustomFields, adminCustomFieldChoices } = await import("../queries/vendors");
    const [items, choices] = await Promise.all([
      listAdminVendorCustomFields(resolved),
      adminCustomFieldChoices(resolved),
    ]);
    return { items, choices };
  }

  async addVendorCustomField(token: string | undefined, body: { customFieldId?: number; location?: string }) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة الحقل مقفولة مؤقتًا في البيئة دي.");
    const customFieldId = Number(body?.customFieldId ?? 0);
    if (!Number.isInteger(customFieldId) || customFieldId <= 0) throw apiError(400, "bad_request", "اختار الحقل.");
    const { addAdminVendorCustomField } = await import("../queries/vendors");
    const id = await addAdminVendorCustomField(customFieldId, String(body?.location ?? ""));
    return { ok: true, id };
  }

  async deleteVendorCustomField(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الحقل مقفول مؤقتًا في البيئة دي.");
    const { deleteAdminVendorCustomField } = await import("../queries/vendors");
    await deleteAdminVendorCustomField(id);
    return { ok: true };
  }

  /** رسائل العملاء: the messages customers left for the shops. */
  async sellerContacts(
    token: string | undefined,
    query: { customer?: string; seller?: string; email?: string; dateAdded?: string },
  ) {
    await this.requireAdmin(token);
    const { listAdminSellerContacts } = await import("../queries/vendors");
    return { items: await listAdminSellerContacts(query) };
  }

  async deleteSellerContact(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الرسالة مقفول مؤقتًا في البيئة دي.");
    const { deleteAdminSellerContact } = await import("../queries/vendors");
    await deleteAdminSellerContact(id);
    return { ok: true };
  }

  /** مناطق البائع: list, save and delete the areas a seller can be listed under. */
  async sellerAreas(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const { listAdminSellerAreas } = await import("../queries/vendors");
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return { items: await listAdminSellerAreas(Number.isFinite(languageId) ? languageId : 1) };
  }

  async saveSellerArea(
    token: string | undefined,
    body: { id?: number; name?: string; sortOrder?: number; status?: boolean; languageId?: number },
  ) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حفظ المنطقة مقفول مؤقتًا في البيئة دي.");
    const name = String(body?.name ?? "").trim();
    if (!name) throw apiError(400, "bad_request", "اكتب اسم المنطقة.");
    const { saveAdminSellerArea } = await import("../queries/vendors");
    const id = await saveAdminSellerArea({
      id: body?.id,
      name,
      sortOrder: Number(body?.sortOrder ?? 0) || 0,
      status: body?.status !== false,
      languageId: Number(body?.languageId ?? 1) || 1,
    });
    return { ok: true, id };
  }

  async deleteSellerArea(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف المنطقة مقفول مؤقتًا في البيئة دي.");
    const { deleteAdminSellerArea } = await import("../queries/vendors");
    await deleteAdminSellerArea(id);
    return { ok: true };
  }

  /** الفواتير المعلقة: the seller plans whose invoice is not settled. */
  async pendingPlanInvoices(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const { listAdminPendingPlanInvoices } = await import("../queries/vendors");
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return { items: await listAdminPendingPlanInvoices(Number.isFinite(languageId) ? languageId : 1) };
  }

  /** حالات فواتير الخطط: the plan invoice statuses, listed and named. */
  async planInvoiceStatuses(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const { listAdminPlanInvoiceStatuses } = await import("../queries/vendors");
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return { items: await listAdminPlanInvoiceStatuses(Number.isFinite(languageId) ? languageId : 1) };
  }

  async deletePlanInvoiceStatus(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حذف الحالة مقفول مؤقتًا في البيئة دي.");
    const { deletePlanInvoiceStatus } = await import("../queries/vendors");
    await deletePlanInvoiceStatus(id);
    return { ok: true };
  }

  async savePlanInvoiceStatus(
    token: string | undefined,
    body: { id?: number; name?: string; languageId?: number; names?: { languageId: number; name: string }[] },
  ) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حفظ الحالة مقفول مؤقتًا في البيئة دي.");
    const name = String(body?.name ?? "").trim();
    if (!name) throw apiError(400, "bad_request", "اكتب اسم الحالة.");
    const languageId = Number(body?.languageId ?? 1) || 1;
    const { createPlanInvoiceStatus, renamePlanInvoiceStatus } = await import("../queries/vendors");
    const id = Number(body?.id ?? 0);
    if (Number.isInteger(id) && id > 0) {
      await renamePlanInvoiceStatus(id, name, languageId);
      return { ok: true, id };
    }
    const created = await createPlanInvoiceStatus(name, languageId);
    for (const extra of body?.names ?? []) {
      const extraName = String(extra?.name ?? "").trim();
      if (extraName) await renamePlanInvoiceStatus(created, extraName, Number(extra.languageId) || languageId);
    }
    return { ok: true, id: created };
  }

  /** عمولة الأقسام: list and save one category's rate. */
  async categoryCommissions(token: string | undefined, query: { languageId?: string }) {
    await this.requireAdmin(token);
    const { listAdminCategoryCommissions } = await import("../queries/vendors");
    const languageId = query.languageId ? Number(query.languageId) : 1;
    return { items: await listAdminCategoryCommissions(Number.isFinite(languageId) ? languageId : 1) };
  }

  async saveCategoryCommission(
    token: string | undefined,
    body: { categoryId?: number; percent?: number; fixed?: number; sellerGroup?: number },
  ) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "حفظ العمولة مقفول مؤقتًا في البيئة دي.");
    const categoryId = Number(body?.categoryId);
    if (!Number.isInteger(categoryId) || categoryId <= 0) throw apiError(400, "bad_request", "اختار القسم.");
    const { setCategoryCommission } = await import("../queries/vendors");
    const sellerGroup = Number(body?.sellerGroup ?? 1) || 1;
    const id = await setCategoryCommission({
      categoryId,
      sellerGroup,
      percent: Number(body?.percent ?? 0),
      fixed: Number(body?.fixed ?? 0),
    });
    return { id };
  }

  /** فاتورة عمولات واحدة, the old commission invoice screen. */
  async commissionInvoiceDetail(token: string | undefined, id: number) {
    await this.requireAdmin(token);
    const { getAdminCommissionInvoice } = await import("../queries/vendors");
    return getAdminCommissionInvoice(id);
  }

  /** خطة: assign a plan to a seller, the old add → plan_confirm → addNewPlan flow. */
  async assignSellerPlan(
    token: string | undefined,
    sellerId: number,
    input: { planId?: number; startNow?: boolean; status?: boolean },
  ) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "تعيين الخطة مقفول مؤقتًا في البيئة دي.");
    const planId = Number(input.planId ?? 0);
    if (!Number.isInteger(planId) || planId <= 0) throw apiError(400, "plan_required", "اختار الخطة.");
    const { assignSellerPlan } = await import("../queries/vendors");
    return assignSellerPlan(sellerId, {
      planId,
      startNow: input.startNow !== false,
      status: input.status !== false,
    });
  }

  /**
   * إرسال رسالة: store a message for a seller. The mail the old flow sends is built behind the
   * store's config flag, off unless the store turns it on.
   */
  async sendSellerMessage(token: string | undefined, sellerId: number, body: { message?: string }) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إرسال الرسالة مقفول مؤقتًا في البيئة دي.");
    const { sendSellerMessage } = await import("../queries/vendors");
    return sendSellerMessage(sellerId, String(body.message ?? ""));
  }

  /** إضافة: create a customer the way the old core customer form does. */
  async createCustomer(token: string | undefined, body: Record<string, unknown>) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إضافة عميل مقفولة مؤقتًا في البيئة دي.");
    const { createCustomer } = await import("./customer-create");
    return createCustomer({
      customerGroupId: Number(body.customerGroupId ?? 0),
      firstname: String(body.firstname ?? ""),
      lastname: String(body.lastname ?? ""),
      email: String(body.email ?? ""),
      telephone: String(body.telephone ?? ""),
      password: String(body.password ?? ""),
      confirm: String(body.confirm ?? ""),
      newsletter: body.newsletter === true,
      status: body.status !== false,
      safe: body.safe !== false,
      address: (body.address ?? null) as never,
    });
  }

  /** حذف: who the confirm screen is about, and how many products the box would take with it. */
  async sellerDeleteInfo(token: string | undefined, sellerId: number) {
    await this.requireAdmin(token);
    const { sellerDeleteCounts } = await import("../queries/seller-delete");
    const counts = await sellerDeleteCounts(sellerId);
    if (!counts) throw apiError(404, "seller_not_found", "البائع مش موجود.");
    return { sellerId: counts.sellerId, seller: counts.seller, store: counts.store, products: counts.products };
  }

  /**
   * حذف: run the old cascade. Only a POST with the confirm flag set reaches it, and it refuses the
   * store's own admin customer ids so a stray call cannot delete the account this screen runs under.
   */
  async deleteSeller(token: string | undefined, sellerId: number, body: { deleteProducts?: boolean; confirm?: boolean }) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "الحذف مقفول مؤقتًا في البيئة دي.");
    if (body.confirm !== true) throw apiError(400, "confirm_required", "الحذف محتاج تأكيد صريح.");
    const { deleteSellerCascade } = await import("../queries/seller-delete");
    try {
      return await deleteSellerCascade(sellerId, body.deleteProducts === true);
    } catch (failure) {
      if (failure instanceof Error && failure.message === "seller_not_found") {
        throw apiError(404, "seller_not_found", "البائع مش موجود.");
      }
      throw failure;
    }
  }

  /** رسائل البائع: one seller's whole thread, as the old eye opens it. */
  async sellerEnquiryThread(token: string | undefined, sellerId: number) {
    await this.requireAdmin(token);
    const { sellerEnquiryThread } = await import("./multivendor");
    const thread = await sellerEnquiryThread(sellerId);
    if (!thread) throw apiError(404, "seller_not_found", "البائع مش موجود.");
    return thread;
  }

  /** إرسال رسالة إلى كل البائع: the old green button. No enquiry row, mail behind the flag. */
  async sendSellerMessageToAll(token: string | undefined, body: { message?: string }) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) throw apiError(503, "writes_disabled", "إرسال الرسالة مقفول مؤقتًا في البيئة دي.");
    const { sendSellerMessageToAll } = await import("../queries/vendors");
    return sendSellerMessageToAll(String(body.message ?? ""));
  }

  /** عرض الاشتراك, one seller's plan rows. */
  async sellerPlan(token: string | undefined, sellerId: number) {
    await this.requireAdmin(token);
    const { getAdminSellerPlan } = await import("../queries/vendors");
    return getAdminSellerPlan(sellerId);
  }

  /** فواتير العمولات, one row per invoice. */
  async commissionInvoices(token: string | undefined, query: { storeId?: string; from?: string; to?: string }) {
    await this.requireAdmin(token);
    const { listAdminCommissionInvoices } = await import("../queries/vendors");
    const storeId = query.storeId ? Number(query.storeId) : undefined;
    return {
      items: await listAdminCommissionInvoices({
        storeId: Number.isFinite(storeId) ? storeId : undefined,
        from: query.from,
        to: query.to,
      }),
    };
  }

  async sellers(token: string | undefined, query: { q?: string; status?: string; page?: string; subscribed?: string }) {
    await this.requireAdmin(token);
    const page = Number(query.page ?? "1");
    return listAdminSellers({
      q: query.q,
      status: query.status === "1" ? true : query.status === "0" ? false : undefined,
      subscribed: query.subscribed === "1" ? true : query.subscribed === "0" ? false : undefined,
      page: Number.isFinite(page) ? page : 1,
    });
  }

  /** وافق / تعطيل on the stores list: one status for the whole selection. */
  async setVendorsStatus(token: string | undefined, storeIds: number[], status: boolean) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(503, "writes_disabled", "تعديل حالة المتاجر مقفول مؤقتًا في البيئة دي.");
    }
    const updated = await setVendorsStatus(storeIds, status);
    return { updated };
  }

  async vendor(token: string | undefined, storeId: number) {
    await this.requireAdmin(token);
    const vendor = await getAdminVendor(storeId);
    if (!vendor) throw apiError(404, "not_found", "المتجر مش موجود.");
    return vendor;
  }

  /** One invoice for a seller's unbilled commission, like the old generate button. */
  async generateCommissionInvoice(
    token: string | undefined,
    storeId: number,
    body: { from?: string; to?: string },
  ) {
    await this.requireAdmin(token);
    if (!dbWritesEnabled()) {
      throw apiError(503, "writes_disabled", "توليد الفواتير مقفول مؤقتًا في البيئة دي.");
    }
    const vendor = await getAdminVendor(storeId);
    if (!vendor) throw apiError(404, "not_found", "المتجر مش موجود.");
    return createCommissionInvoice(vendor.sellerId, { from: body.from, to: body.to });
  }

  private async requireAdmin(token: string | undefined): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const admin = await getAdminById(adminId);
    if (!admin) throw apiError(401, "unauthenticated", "سجّل الدخول.");
  }
}
