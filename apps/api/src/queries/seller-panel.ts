import { BadRequestException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { toNumber } from "./money";
import { oldDateSql, oldDateIso } from "../common/old-dates";

/**
 * The seller panel's smaller lists.
 *
 * Each one reads the table the old panel reads for the same screen, scoped to
 * the signed-in seller, newest first, and returns plain rows the page can print
 * without knowing the table shape.
 */

export type SellerReviewRow = {
  id: number;
  customer: string;
  title: string;
  description: string;
  rating: number;
  status: boolean;
  createdAt: string;
};

/** What customers wrote about this seller's shop, newest first. */
export async function listSellerReviews(sellerId: number): Promise<SellerReviewRow[]> {
  const rows = await db.purpletreeVendorReviews.findMany({
    where: { seller_id: sellerId },
    orderBy: { created_at: "desc" },
    take: 200,
    select: {
      id: true,
      review_title: true,
      review_description: true,
      rating: true,
      status: true,
      created_at: true,
      customer: { select: { firstname: true, lastname: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    customer: `${row.customer.firstname} ${row.customer.lastname}`.trim(),
    title: row.review_title,
    description: row.review_description,
    rating: row.rating,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  }));
}

export type SellerEnquiryRow = {
  id: number;
  name: string;
  email: string;
  message: string;
  fromCustomer: boolean;
  createdAt: string;
};

/**
 * The shop's inbox, both directions.
 *
 * The old panel keeps two tables: oc_purpletree_vendor_contact holds what a
 * customer sent the shop, and oc_purpletree_vendor_enquiries holds what the
 * store's own administration sent it. `contact_from` tells them apart, so one
 * list can show the shop's whole correspondence in date order.
 */
export async function listSellerEnquiries(sellerId: number): Promise<SellerEnquiryRow[]> {
  const [fromCustomers, fromAdmin] = await Promise.all([
    db.purpletreeVendorContact.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 200,
      select: {
        id: true,
        customer_name: true,
        customer_email: true,
        customer_message: true,
        created_at: true,
      },
    }),
    db.purpletreeVendorEnquiries.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 200,
      select: { id: true, message: true, created_at: true },
    }),
  ]);

  const rows: SellerEnquiryRow[] = [
    ...fromCustomers.map((row) => ({
      id: row.id,
      name: row.customer_name,
      email: row.customer_email,
      message: row.customer_message,
      fromCustomer: true,
      createdAt: row.created_at.toISOString(),
    })),
    ...fromAdmin.map((row) => ({
      id: row.id,
      name: "إدارة المتجر",
      email: "",
      message: row.message,
      fromCustomer: false,
      createdAt: row.created_at.toISOString(),
    })),
  ];
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return rows;
}

export type SellerShippingRow = {
  id: number;
  country: string;
  zipFrom: string;
  zipTo: string;
  weightFrom: number;
  weightTo: number;
  price: number;
  maxDays: number;
};

/** The shop's own shipping rates, per zone and weight band. */
export async function listSellerShipping(sellerId: number): Promise<SellerShippingRow[]> {
  const rows = await db.purpletreeVendorShipping.findMany({
    where: { seller_id: sellerId },
    orderBy: [{ shipping_country: "asc" }, { weight_from: "asc" }],
    select: {
      id: true,
      shipping_country: true,
      zipcode_from: true,
      zipcode_to: true,
      weight_from: true,
      weight_to: true,
      shipping_price: true,
      max_days: true,
    },
  });
  const countryIds = [...new Set(rows.map((row) => row.shipping_country))];
  const countries = countryIds.length
    ? await db.country.findMany({ where: { country_id: { in: countryIds } }, select: { country_id: true, name: true } })
    : [];
  const names = new Map(countries.map((row) => [row.country_id, row.name]));
  return rows.map((row) => ({
    id: row.id,
    country: names.get(row.shipping_country) ?? `#${row.shipping_country}`,
    zipFrom: row.zipcode_from,
    zipTo: row.zipcode_to,
    weightFrom: toNumber(row.weight_from),
    weightTo: toNumber(row.weight_to),
    price: toNumber(row.shipping_price),
    maxDays: row.max_days,
  }));
}

export type SellerBlogRow = {
  id: number;
  title: string;
  author: string;
  status: boolean;
  comments: number;
  createdAt: string;
};

/**
 * The shop's blog posts.
 *
 * The post's own row carries the author and the state, and its title lives in
 * the description table, which the generated client skips, so that one column is
 * read with a plain query against the same table the old panel reads.
 */
export async function listSellerBlogPosts(sellerId: number, languageId: number): Promise<SellerBlogRow[]> {
  const posts = await db.purpletreeVendorBlogPost.findMany({
    where: { seller_id: sellerId },
    orderBy: { blog_post_id: "desc" },
    take: 200,
    select: {
      blog_post_id: true,
      author: true,
      sort_order: true,
      status: true,
      created_at: true,
      _count: { select: { purpletreeVendorBlogPostComments: true } },
    },
  });
  if (posts.length === 0) return [];
  const ids = posts.map((post) => post.blog_post_id);
  const titles = await db.$queryRaw<{ blog_post_id: number; title: string }[]>`
    SELECT blog_post_id, title FROM oc_purpletree_vendor_blog_post_description
    WHERE language_id = ${languageId} AND blog_post_id IN (${Prisma.join(ids)})
  `;
  const names = new Map(titles.map((row) => [Number(row.blog_post_id), row.title]));
  return posts.map((post) => ({
    id: post.blog_post_id,
    title: names.get(post.blog_post_id) ?? `#${post.blog_post_id}`,
    author: post.author,
    sortOrder: post.sort_order,
    status: post.status,
    comments: post._count.purpletreeVendorBlogPostComments,
    createdAt: post.created_at.toISOString(),
  }));
}

export type SellerBlogCommentRow = {
  id: number;
  post: string;
  name: string;
  email: string;
  text: string;
  status: boolean;
  createdAt: string;
};

/** The comments customers left on this shop's posts. */
export async function listSellerBlogComments(sellerId: number, languageId: number): Promise<SellerBlogCommentRow[]> {
  const posts = await db.purpletreeVendorBlogPost.findMany({ where: { seller_id: sellerId }, select: { blog_post_id: true } });
  if (posts.length === 0) return [];
  const ids = posts.map((post) => post.blog_post_id);
  const rows = await db.purpletreeVendorBlogPostComment.findMany({
    where: { blog_post_id: { in: ids } },
    orderBy: { blog_comment_id: "desc" },
    take: 200,
    select: { blog_comment_id: true, blog_post_id: true, name: true, email_id: true, text: true, status: true, created_at: true },
  });
  const titles = await db.$queryRaw<{ blog_post_id: number; title: string }[]>`
    SELECT blog_post_id, title FROM oc_purpletree_vendor_blog_post_description
    WHERE language_id = ${languageId} AND blog_post_id IN (${Prisma.join(ids)})
  `;
  const names = new Map(titles.map((row) => [Number(row.blog_post_id), row.title]));
  return rows.map((row) => ({
    id: row.blog_comment_id,
    post: names.get(row.blog_post_id) ?? `#${row.blog_post_id}`,
    name: row.name,
    email: row.email_id,
    text: row.text,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  }));
}

export type SellerPlanRow = {
  planId: number;
  name: string;
  products: number;
  featured: number;
  joiningFee: number;
  price: number;
  validity: number;
  status: boolean;
  /** The plan this shop's `seller_plan` row with status = 1 points at — the old `sellerPlanId()`. */
  isCurrent: boolean;
  /** The end the old screen prints: new_end_date, else end_date, else start_date + the plan's validity. */
  endsOn: string | null;
  /** The old `getSubscriptionStauts()` result: true when the shop's plan_subscription status matches the plan's. */
  subscribed: boolean;
};

/**
 * The subscription plans on offer, and this shop's own state on each, as the old seller screen reads it.
 *
 * Three rules come straight from the old store (read over the read-only SSH path on 2026-12-14):
 *
 *   - the current plan is the `oc_purpletree_vendor_seller_plan` row with `status = 1`
 *     (`subscriptionplan.php` model `sellerPlanId()`), not simply the newest row;
 *   - a zero date is not an expiry: `new_end_date` is used when it is set, else `end_date`, and when both are
 *     `0000-00-00` the end is **start_date + the plan's validity days** (controller lines 100/103 and 1560);
 *   - the subscription counts as enabled only when `oc_purpletree_vendor_plan_subscription.status_id` equals the
 *     plan's own `status` for that seller (`getSubscriptionStauts()`), and the old page prints تمكين / معاق.
 */
export async function listSellerPlans(sellerId: number, languageId: number): Promise<SellerPlanRow[]> {
  const [plans, descriptions, currentRows] = await Promise.all([
    db.purpletreeVendorPlan.findMany({ orderBy: { plan_id: "asc" } }),
    db.purpletreeVendorPlanDescription.findMany({ where: { language_id: languageId }, select: { plan_id: true, plan_name: true } }),
    // start_date, end_date and new_end_date all carry 0000-00-00 in the copy, which Prisma cannot read as a
    // DateTime, so the row is read through the zero-date normaliser and the derived end is computed in SQL
    // exactly as the old controller computes it.
    db.$queryRaw<
      {
        plan_id: number;
        status: number;
        plan_status: number | null;
        sub_status: number | null;
        derived_end: string | null;
      }[]
    >`
      SELECT sp.plan_id,
             sp.status,
             p.status AS plan_status,
             ps.status_id AS sub_status,
             ${Prisma.raw(oldDateSql("sp.new_end_date"))} AS new_end_date,
             ${Prisma.raw(oldDateSql("sp.end_date"))} AS end_date,
             ${Prisma.raw("DATE_FORMAT(DATE_ADD(sp.start_date, INTERVAL p.validity DAY), '%Y-%m-%dT%H:%i:%s')")} AS derived_end
      FROM oc_purpletree_vendor_seller_plan sp
      LEFT JOIN oc_purpletree_vendor_plan p ON p.plan_id = sp.plan_id
      LEFT JOIN oc_purpletree_vendor_plan_subscription ps ON ps.seller_id = sp.seller_id
      WHERE sp.seller_id = ${sellerId} AND sp.status = 1
      ORDER BY sp.id DESC
      LIMIT 1
    `.then((rows) =>
      rows.map((row) => ({
        plan_id: Number(row.plan_id),
        status: Number(row.status),
        plan_status: row.plan_status === null ? null : Number(row.plan_status),
        sub_status: row.sub_status === null ? null : Number(row.sub_status),
        derived_end: row.derived_end ?? null,
      })),
    ),
  ]);
  const names = new Map(descriptions.map((row) => [row.plan_id, row.plan_name]));
  const current = currentRows[0] ?? null;
  const subscribed = Boolean(current) && current.sub_status !== null && current.sub_status === current.plan_status;

  return plans.map((plan) => ({
    planId: plan.plan_id,
    name: names.get(plan.plan_id) ?? `#${plan.plan_id}`,
    products: plan.no_of_product,
    featured: plan.no_of_featured_product,
    joiningFee: toNumber(plan.joining_fee),
    price: toNumber(plan.subscription_price),
    validity: plan.validity,
    status: plan.status === 1,
    isCurrent: current?.plan_id === plan.plan_id,
    endsOn: current?.plan_id === plan.plan_id ? current.derived_end : null,
    subscribed: current?.plan_id === plan.plan_id && subscribed,
  }));
}

export type SellerPlanInvoiceRow = {
  invoiceId: number;
  plan: string;
  paymentMode: string;
  status: string;
  total: number;
  createdAt: string;
};

/** The subscription invoices the store has issued to this shop. */
export async function listSellerPlanInvoices(sellerId: number, languageId: number): Promise<SellerPlanInvoiceRow[]> {
  const invoices = await db.purpletreeVendorPlanInvoice.findMany({
    where: { seller_id: sellerId },
    orderBy: { invoice_id: "desc" },
    take: 200,
    select: {
      invoice_id: true,
      plan_id: true,
      payment_mode: true,
      created_date: true,
      status: { select: { status_id: true } },
      purpletreeVendorPlanInvoiceItems: { select: { price: true } },
    },
  });
  if (invoices.length === 0) return [];
  const [plans, statuses] = await Promise.all([
    db.purpletreeVendorPlanDescription.findMany({ where: { language_id: languageId }, select: { plan_id: true, plan_name: true } }),
    db.purpletreeVendorPlanInvoiceStatusL.findMany({ where: { language_id: languageId }, select: { status_id: true, status: true } }),
  ]);
  const planNames = new Map(plans.map((row) => [row.plan_id, row.plan_name]));
  const statusNames = new Map(statuses.map((row) => [row.status_id, row.status]));
  return invoices.map((row) => ({
    invoiceId: row.invoice_id,
    plan: planNames.get(row.plan_id) ?? `#${row.plan_id}`,
    paymentMode: row.payment_mode,
    status: statusNames.get(row.status.status_id) ?? `#${row.status.status_id}`,
    total: row.purpletreeVendorPlanInvoiceItems.reduce((sum, item) => sum + toNumber(item.price), 0),
    createdAt: row.created_date.toISOString(),
  }));
}

/** The catalog pieces this shop owns: its attributes, groups, options and files. */
export type SellerNamedRow = { id: number; name: string; extra?: string };

export type SellerAttributeRow = {
  id: number;
  name: string;
  group: string;
  sortOrder: number;
};

/** صفات المنتج: each attribute with the group it belongs to and its sort order, as the old list shows. */
export async function listSellerAttributes(sellerId: number, languageId: number): Promise<SellerAttributeRow[]> {
  const links = await db.purpletreeVendorAttribute.findMany({
    where: { seller_id: sellerId },
    select: { attribute_id: true },
  });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.attribute_id);
  const rows = await db.attribute.findMany({
    where: { attribute_id: { in: ids } },
    select: { attribute_id: true, attribute_group_id: true, sort_order: true },
  });
  const [names, allNames, groups] = await Promise.all([
    db.attributeDescription.findMany({
      where: { attribute_id: { in: ids }, language_id: languageId },
      select: { attribute_id: true, name: true },
    }),
    db.attributeDescription.findMany({
      where: { attribute_id: { in: ids } },
      select: { attribute_id: true, language_id: true, name: true },
    }),
    db.attributeGroupDescription.findMany({
      where: { language_id: languageId },
      select: { attribute_group_id: true, name: true },
    }),
  ]);
  const nameMap = new Map(names.map((row) => [row.attribute_id, row.name]));
  const groupMap = new Map(groups.map((row) => [row.attribute_group_id, row.name]));
  const byId = new Map(rows.map((row) => [row.attribute_id, row]));
  return ids.map((id) => {
    const row = byId.get(id);
    return {
      id,
      name: nameMap.get(id) ?? `#${id}`,
      group: row ? groupMap.get(row.attribute_group_id) ?? "" : "",
      groupId: row?.attribute_group_id ?? 0,
      sortOrder: row?.sort_order ?? 0,
      names: allNames
        .filter((entry) => entry.attribute_id === id)
        .map((entry) => ({ languageId: entry.language_id, name: entry.name })),
    };
  });
}

export async function listSellerAttributeGroups(sellerId: number, languageId: number): Promise<SellerNamedRow[]> {
  const links = await db.purpletreeVendorAttributeGroup.findMany({ where: { seller_id: sellerId }, select: { attribute_group_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.attribute_group_id);
  const names = await db.attributeGroupDescription.findMany({
    where: { attribute_group_id: { in: ids }, language_id: languageId },
    select: { attribute_group_id: true, name: true },
  });
  const map = new Map(names.map((row) => [row.attribute_group_id, row.name]));
  return ids.map((id) => ({ id, name: map.get(id) ?? `#${id}` }));
}

export async function listSellerOptions(sellerId: number, languageId: number): Promise<SellerOptionRow[]> {
  const links = await db.purpletreeVendorOption.findMany({ where: { seller_id: sellerId }, select: { option_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.option_id);
  const [names, allNames, rows, values, valueNames] = await Promise.all([
    db.optionDescription.findMany({
      where: { option_id: { in: ids }, language_id: languageId },
      select: { option_id: true, name: true },
    }),
    db.optionDescription.findMany({
      where: { option_id: { in: ids } },
      select: { option_id: true, language_id: true, name: true },
    }),
    db.option.findMany({ where: { option_id: { in: ids } }, select: { option_id: true, sort_order: true, type: true } }),
    db.optionValue.findMany({
      where: { option_id: { in: ids } },
      orderBy: [{ option_id: "asc" }, { sort_order: "asc" }, { option_value_id: "asc" }],
      select: { option_value_id: true, option_id: true, image: true, sort_order: true },
    }),
    db.optionValueDescription.findMany({
      where: { option_id: { in: ids } },
      select: { option_value_id: true, language_id: true, name: true },
    }),
  ]);
  const nameMap = new Map(names.map((row) => [row.option_id, row.name]));
  const typeMap = new Map(rows.map((row) => [row.option_id, row]));
  return ids.map((id) => ({
    id,
    name: nameMap.get(id) ?? `#${id}`,
    group: "",
    sortOrder: typeMap.get(id)?.sort_order ?? 0,
    type: typeMap.get(id)?.type ?? "select",
    names: allNames
      .filter((entry) => entry.option_id === id)
      .map((entry) => ({ languageId: entry.language_id, name: entry.name })),
    values: values
      .filter((entry) => entry.option_id === id)
      .map((entry) => ({
        id: entry.option_value_id,
        image: entry.image,
        sortOrder: entry.sort_order,
        names: valueNames
          .filter((row) => row.option_value_id === entry.option_value_id)
          .map((row) => ({ languageId: row.language_id, name: row.name })),
      })),
  }));
}

/** خيارات المنتج: the option types the old form offers, in its order. */
export const SELLER_OPTION_TYPES = [
  "select",
  "radio",
  "checkbox",
  "text",
  "textarea",
  "file",
  "date",
  "time",
  "datetime",
] as const;

export type SellerOptionValueInput = { id?: number; image: string; sortOrder: number; names: SellerNameInput[] };
export type SellerOptionInput = {
  type: string;
  sortOrder: number;
  names: SellerNameInput[];
  values: SellerOptionValueInput[];
};

function cleanType(value: string): string {
  return (SELLER_OPTION_TYPES as readonly string[]).includes(value) ? value : "select";
}

function cleanValues(values: SellerOptionValueInput[]): SellerOptionValueInput[] {
  return (values ?? [])
    .map((row) => ({
      id: Number(row.id) > 0 ? Number(row.id) : undefined,
      image: String(row.image ?? "").trim().slice(0, 255),
      sortOrder: Number(row.sortOrder) || 0,
      names: cleanNames(row.names ?? []),
    }))
    .filter((row) => row.names.length > 0);
}

export async function createSellerOption(sellerId: number, input: SellerOptionInput): Promise<number> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم الخيار مطلوب.");
  const values = cleanValues(input.values);
  return db.$transaction(async (tx) => {
    const created = await tx.option.create({
      data: { type: cleanType(input.type), sort_order: Number(input.sortOrder) || 0 },
      select: { option_id: true },
    });
    await tx.purpletreeVendorOption.create({ data: { seller_id: sellerId, option_id: created.option_id } });
    await tx.optionDescription.createMany({
      data: names.map((row) => ({ option_id: created.option_id, language_id: row.languageId, name: row.name })),
    });
    for (const value of values) {
      const saved = await tx.optionValue.create({
        data: { option_id: created.option_id, image: value.image, sort_order: value.sortOrder },
        select: { option_value_id: true },
      });
      await tx.optionValueDescription.createMany({
        data: value.names.map((row) => ({
          option_value_id: saved.option_value_id,
          option_id: created.option_id,
          language_id: row.languageId,
          name: row.name,
        })),
      });
    }
    return created.option_id;
  });
}

export async function updateSellerOption(sellerId: number, optionId: number, input: SellerOptionInput): Promise<boolean> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم الخيار مطلوب.");
  const owned = await db.purpletreeVendorOption.count({ where: { seller_id: sellerId, option_id: optionId } });
  if (owned === 0) throw new BadRequestException("الخيار مش على متجرك.");
  const values = cleanValues(input.values);
  await db.$transaction(async (tx) => {
    await tx.option.update({
      where: { option_id: optionId },
      data: { type: cleanType(input.type), sort_order: Number(input.sortOrder) || 0 },
    });
    await tx.optionDescription.deleteMany({ where: { option_id: optionId } });
    await tx.optionDescription.createMany({
      data: names.map((row) => ({ option_id: optionId, language_id: row.languageId, name: row.name })),
    });
    // A row the form shows is updated in place by its id; a row without an id is new. Only
    // rows the seller dropped by hand are deleted, and never one a product still points at —
    // re-inserting every value on each save would duplicate the ones already in use.
    const existing = await tx.optionValue.findMany({
      where: { option_id: optionId },
      select: { option_value_id: true },
    });
    const existingIds = new Set(existing.map((row) => row.option_value_id));
    const submittedIds = new Set(values.filter((row) => row.id && existingIds.has(row.id)).map((row) => row.id as number));
    const used = await tx.productOptionValue.findMany({ where: { option_id: optionId }, select: { option_value_id: true } });
    const keep = new Set(used.map((row) => row.option_value_id));
    const stale = [...existingIds].filter((id) => !submittedIds.has(id) && !keep.has(id));
    if (stale.length > 0) {
      await tx.optionValueDescription.deleteMany({ where: { option_value_id: { in: stale } } });
      await tx.optionValue.deleteMany({ where: { option_value_id: { in: stale } } });
    }
    for (const value of values) {
      const saved = value.id && existingIds.has(value.id)
        ? await tx.optionValue.update({
            where: { option_value_id: value.id },
            data: { image: value.image, sort_order: value.sortOrder },
            select: { option_value_id: true },
          })
        : await tx.optionValue.create({
            data: { option_id: optionId, image: value.image, sort_order: value.sortOrder },
            select: { option_value_id: true },
          });
      await tx.optionValueDescription.deleteMany({ where: { option_value_id: saved.option_value_id } });
      await tx.optionValueDescription.createMany({
        data: value.names.map((row) => ({
          option_value_id: saved.option_value_id,
          option_id: optionId,
          language_id: row.languageId,
          name: row.name,
        })),
      });
    }
  });
  return true;
}

export async function deleteSellerOption(sellerId: number, optionId: number): Promise<boolean> {
  const owned = await db.purpletreeVendorOption.count({ where: { seller_id: sellerId, option_id: optionId } });
  if (owned === 0) throw new BadRequestException("الخيار مش على متجرك.");
  const used = await db.productOption.count({ where: { option_id: optionId } });
  if (used > 0) throw new BadRequestException("فيه منتجات بتستخدم الخيار ده. شيله من المنتجات الأول.");
  await db.$transaction(async (tx) => {
    await tx.optionValueDescription.deleteMany({ where: { option_id: optionId } });
    await tx.optionValue.deleteMany({ where: { option_id: optionId } });
    await tx.optionDescription.deleteMany({ where: { option_id: optionId } });
    await tx.purpletreeVendorOption.deleteMany({ where: { option_id: optionId } });
    await tx.option.delete({ where: { option_id: optionId } });
  });
  return true;
}

export async function listSellerDownloads(sellerId: number, languageId: number): Promise<SellerNamedRow[]> {
  const links = await db.purpletreeVendorDownloads.findMany({ where: { seller_id: sellerId }, select: { download_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.download_id);
  const [files, names] = await Promise.all([
    db.download.findMany({ where: { download_id: { in: ids } }, select: { download_id: true, filename: true, date_added: true } }),
    db.downloadDescription.findMany({ where: { download_id: { in: ids }, language_id: languageId }, select: { download_id: true, name: true } }),
  ]);
  const fileMap = new Map(files.map((row) => [row.download_id, row.filename]));
  const dateMap = new Map(files.map((row) => [row.download_id, row.date_added]));
  const nameMap = new Map(names.map((row) => [row.download_id, row.name]));
  return ids.map((id) => ({
    id,
    name: nameMap.get(id) ?? `#${id}`,
    extra: fileMap.get(id) ?? "",
    dateAdded: dateMap.get(id) ? dateMap.get(id)!.toISOString() : "",
  }));
}

/**
 * إدارة التنزيلات, the old seller downloads add: the file goes into the store's download directory, then
 * `oc_download`, one `oc_download_description` per language, and the `oc_purpletree_vendor_downloads` link
 * that makes it this shop's file — the old `addDownload()` writes exactly those three.
 */
export async function createSellerDownload(
  sellerId: number,
  input: { file?: { originalname?: string; mimetype: string; size: number; buffer: Buffer }; nameAr: string; nameEn: string; mask: string },
): Promise<{ downloadId: number }> {
  const { createDownload } = await import("../admin/downloads");
  const downloadId = await createDownload(input);
  await db.purpletreeVendorDownloads.create({ data: { download_id: downloadId, seller_id: sellerId } });
  return { downloadId };
}

/**
 * The old seller delete removes the shop's link and the download row with its descriptions, and the file it
 * wrote. It only ever touches a download this shop is linked to.
 */
export async function deleteSellerDownload(sellerId: number, downloadId: number): Promise<{ deleted: boolean }> {
  const link = await db.purpletreeVendorDownloads.findFirst({
    where: { seller_id: sellerId, download_id: downloadId },
    select: { download_id: true },
  });
  if (!link) throw new BadRequestException("الملف مش على متجرك.");
  // The shop's link goes first, then the admin path does the rest: it refuses a file a product still offers and
  // it removes the stored bytes. Deleting the rows here alone left the uploaded file behind on disk.
  await db.purpletreeVendorDownloads.deleteMany({ where: { seller_id: sellerId, download_id: downloadId } });
  const { deleteDownload } = await import("../admin/downloads");
  await deleteDownload(downloadId);
  return { deleted: true };
}

/** One of this shop's files, with both names and its mask, for the old downloads/edit form. */
export async function getSellerDownload(
  sellerId: number,
  downloadId: number,
): Promise<{ id: number; nameAr: string; nameEn: string; mask: string; filename: string }> {
  const link = await db.purpletreeVendorDownloads.findFirst({
    where: { seller_id: sellerId, download_id: downloadId },
    select: { download_id: true },
  });
  if (!link) throw new BadRequestException("الملف مش على متجرك.");
  const row = await db.download.findUnique({
    where: { download_id: downloadId },
    select: { download_id: true, filename: true, mask: true },
  });
  if (!row) throw new BadRequestException("الملف مش موجود.");
  const languages = await db.language.findMany({
    select: { language_id: true, code: true },
    orderBy: { sort_order: "asc" },
  });
  const ar = languages.find((entry) => entry.code === "ar")?.language_id ?? languages[0]?.language_id ?? 1;
  const en = languages.find((entry) => entry.code === "en")?.language_id ?? languages[1]?.language_id ?? ar;
  const names = await db.downloadDescription.findMany({
    where: { download_id: downloadId },
    select: { language_id: true, name: true },
  });
  const arName = names.find((entry) => entry.language_id === ar)?.name ?? names[0]?.name ?? "";
  const enName = names.find((entry) => entry.language_id === en)?.name ?? arName;
  return { id: row.download_id, nameAr: arName, nameEn: enName, mask: String(row.mask ?? ""), filename: row.filename };
}

/**
 * إدارة التنزيلات, the old seller downloads/edit: the same three writes as the add — `oc_download` filename and
 * mask, and one `oc_download_description` per language — but only for a file this shop is linked to.
 */
export async function updateSellerDownload(
  sellerId: number,
  downloadId: number,
  input: { file?: { originalname?: string; mimetype: string; size: number; buffer: Buffer }; nameAr: string; nameEn: string; mask: string },
): Promise<{ updated: boolean }> {
  const link = await db.purpletreeVendorDownloads.findFirst({
    where: { seller_id: sellerId, download_id: downloadId },
    select: { download_id: true },
  });
  if (!link) throw new BadRequestException("الملف مش على متجرك.");
  const { updateDownload } = await import("../admin/downloads");
  await updateDownload({ id: downloadId, ...input });
  return { updated: true };
}

export type SellerProfileInput = { firstname: string; lastname: string; email: string; telephone: string };

/** The four account fields the old panel lets a seller edit. */
export async function saveSellerProfile(sellerId: number, input: SellerProfileInput): Promise<void> {
  const clash = await db.customer.findFirst({
    where: { email: input.email, NOT: { customer_id: sellerId } },
    select: { customer_id: true },
  });
  if (clash) {
    throw new BadRequestException({
      code: "email_taken",
      message: "البريد الإلكتروني ده مستخدم على حساب تاني.",
    });
  }
  await db.customer.update({
    where: { customer_id: sellerId },
    data: {
      firstname: input.firstname,
      lastname: input.lastname,
      email: input.email,
      telephone: input.telephone,
    },
  });
}

export type SellerCouponRow = {
  couponId: number;
  name: string;
  code: string;
  discount: number;
  dateStart: string;
  dateEnd: string;
  status: boolean;
};

/**
 * The seller's own coupons.
 *
 * PurpleTree links a coupon to its seller through oc_purpletree_vendor_coupons;
 * the coupon itself is an ordinary oc_coupon row. The two dates are read as text
 * because the store keeps '0000-00-00' in them, which Prisma refuses as a Date.
 */
export async function listSellerCoupons(sellerId: number): Promise<SellerCouponRow[]> {
  const rows = await db.$queryRaw<
    { coupon_id: number; name: string; code: string; discount: unknown; date_start: string | null; date_end: string | null; status: number }[]
  >`
    SELECT c.coupon_id, c.name, c.code, c.discount,
           CAST(c.date_start AS CHAR) AS date_start,
           CAST(c.date_end AS CHAR) AS date_end,
           c.status
    FROM oc_purpletree_vendor_coupons vc
    JOIN oc_coupon c ON c.coupon_id = vc.coupon_id
    WHERE vc.seller_id = ${sellerId}
    ORDER BY c.coupon_id DESC
  `;
  return rows.map((row) => ({
    couponId: row.coupon_id,
    name: row.name,
    code: row.code,
    discount: Number(row.discount),
    dateStart: row.date_start && !row.date_start.startsWith("0000") ? row.date_start : "",
    dateEnd: row.date_end && !row.date_end.startsWith("0000") ? row.date_end : "",
    status: Boolean(row.status),
  }));
}

export type SellerCouponInput = {
  name: string;
  code: string;
  type: string;
  discount: number;
  total: number;
  logged: boolean;
  shipping: boolean;
  dateStart?: string;
  dateEnd?: string;
  usesTotal: number;
  usesCustomer: number;
  status: boolean;
  productIds: number[];
  categoryIds: number[];
};

/** Only the seller's own products and categories may be attached to their coupon. */
async function ownCouponTargets(sellerId: number, input: SellerCouponInput) {
  const [products, categories] = await Promise.all([
    input.productIds.length
      ? db.purpletreeVendorProducts.findMany({
          where: { seller_id: sellerId, product_id: { in: input.productIds } },
          select: { product_id: true },
        })
      : [],
    input.categoryIds.length
      ? db.purpletreeVendorAllowedCategory.findMany({
          where: { seller_id: sellerId, category_id: { in: input.categoryIds.map(String) } },
          select: { category_id: true },
        })
      : [],
  ]);
  return {
    productIds: products.map((row) => row.product_id),
    categoryIds: categories.map((row) => Number(row.category_id)).filter((id) => Number.isInteger(id)),
  };
}

export async function createSellerCoupon(sellerId: number, input: SellerCouponInput): Promise<number> {
  const targets = await ownCouponTargets(sellerId, input);
  return db.$transaction(async (tx) => {
    const coupon = await tx.coupon.create({
      data: {
        name: input.name,
        code: input.code,
        type: input.type,
        discount: input.discount,
        logged: input.logged,
        shipping: input.shipping,
        total: input.total,
        exclude_product: "",
        ...(input.dateStart ? { date_start: new Date(`${input.dateStart}T00:00:00`) } : {}),
        ...(input.dateEnd ? { date_end: new Date(`${input.dateEnd}T00:00:00`) } : {}),
        uses_total: input.usesTotal,
        uses_customer: String(input.usesCustomer),
        status: input.status,
        is_abandoned: "",
        date_added: new Date(),
      },
      select: { coupon_id: true },
    });
    await tx.purpletreeVendorCoupons.create({ data: { coupon_id: coupon.coupon_id, seller_id: sellerId } });
    if (targets.productIds.length) {
      await tx.couponProduct.createMany({
        data: targets.productIds.map((productId) => ({ coupon_id: coupon.coupon_id, product_id: productId })),
      });
    }
    if (targets.categoryIds.length) {
      await tx.couponCategory.createMany({
        data: targets.categoryIds.map((categoryId) => ({ coupon_id: coupon.coupon_id, category_id: categoryId })),
      });
    }
    return coupon.coupon_id;
  });
}

/** A seller may only touch a coupon that is linked to them. */
async function ownCoupon(sellerId: number, couponId: number) {
  const link = await db.purpletreeVendorCoupons.findFirst({
    where: { coupon_id: couponId, seller_id: sellerId },
    select: { coupon_id: true },
  });
  return link !== null;
}

export async function deleteSellerCoupon(sellerId: number, couponId: number): Promise<boolean> {
  if (!(await ownCoupon(sellerId, couponId))) return false;
  await db.$transaction(async (tx) => {
    await tx.couponProduct.deleteMany({ where: { coupon_id: couponId } });
    await tx.couponCategory.deleteMany({ where: { coupon_id: couponId } });
    await tx.couponHistory.deleteMany({ where: { coupon_id: couponId } });
    await tx.purpletreeVendorCoupons.deleteMany({ where: { coupon_id: couponId } });
    await tx.coupon.delete({ where: { coupon_id: couponId } });
  });
  return true;
}

/** The pickers on the seller's coupon form: their own products and allowed categories. */
export async function sellerCouponOptions(sellerId: number, languageId: number) {
  const [products, categories] = await Promise.all([
    db.purpletreeVendorProducts.findMany({
      where: { seller_id: sellerId },
      select: { product_id: true, product: { select: { productDescriptions: { select: { name: true, language_id: true } } } } },
      take: 200,
    }),
    db.purpletreeVendorAllowedCategory.findMany({
      where: { seller_id: sellerId },
      select: { category_id: true },
    }),
  ]);
  const nameOf = (list: { name: string; language_id: number }[]) =>
    list.find((entry) => entry.language_id === languageId)?.name ?? list[0]?.name ?? "";
  const categoryIds = categories.map((row) => Number(row.category_id)).filter((id) => Number.isInteger(id));
  const categoryNames = categoryIds.length
    ? await db.categoryDescription.findMany({
        where: { category_id: { in: categoryIds }, language_id: languageId },
        select: { category_id: true, name: true },
      })
    : [];
  const categoryNameById = new Map(categoryNames.map((row) => [row.category_id, row.name]));
  return {
    products: products
      .map((row) => ({ id: row.product_id, name: nameOf(row.product?.productDescriptions ?? []) }))
      .sort((a, b) => a.name.localeCompare(b.name, "ar")),
    categories: categoryIds
      .map((id) => ({ id, name: categoryNameById.get(id) ?? `قسم ${id}` }))
      .sort((a, b) => a.name.localeCompare(b.name, "ar")),
  };
}

export type SellerReturnRow = {
  returnId: number;
  orderId: number;
  customer: string;
  product: string;
  model: string;
  statusId: number;
  statusName: string;
  dateAdded: string;
  dateModified: string;
};

/**
 * The shop's returns, from oc_purpletree_vendor_products_return.
 *
 * The old seller screen filters on exactly these six things, so they are the
 * query's six optional filters. Dates are read as text because the store keeps
 * '0000-00-00' in them and Prisma refuses that as a Date.
 */
export async function listSellerReturns(
  sellerId: number,
  filters: {
    returnId?: number;
    orderId?: number;
    product?: string;
    statusId?: number;
    dateAdded?: string;
    dateModified?: string;
  },
  languageId: number,
): Promise<SellerReturnRow[]> {
  const rows = await db.$queryRaw<
    {
      return_id: number;
      order_id: number;
      firstname: string;
      lastname: string;
      product: string;
      model: string;
      return_status_id: number;
      date_added: string | null;
      date_modified: string | null;
    }[]
  >`
    SELECT r.return_id, r.order_id, r.firstname, r.lastname, r.product, r.model, r.return_status_id,
           CAST(r.date_added AS CHAR) AS date_added,
           CAST(r.date_modified AS CHAR) AS date_modified
    FROM oc_purpletree_vendor_products_return vpr
    JOIN oc_return r ON r.return_id = vpr.return_id
    WHERE vpr.seller_id = ${sellerId}
      AND (${filters.returnId ?? null} IS NULL OR r.return_id = ${filters.returnId ?? null})
      AND (${filters.orderId ?? null} IS NULL OR r.order_id = ${filters.orderId ?? null})
      AND (${filters.product ?? null} IS NULL OR r.product LIKE CONCAT('%', ${filters.product ?? null}, '%'))
      AND (${filters.statusId ?? null} IS NULL OR r.return_status_id = ${filters.statusId ?? null})
      AND (${filters.dateAdded ?? null} IS NULL OR DATE(r.date_added) = ${filters.dateAdded ?? null})
      AND (${filters.dateModified ?? null} IS NULL OR DATE(r.date_modified) = ${filters.dateModified ?? null})
    ORDER BY r.return_id DESC
    LIMIT 100
  `;
  const statuses = await db.returnStatus.findMany({
    where: { language_id: languageId },
    select: { return_status_id: true, name: true },
  });
  const statusNames = new Map(statuses.map((row) => [row.return_status_id, row.name]));
  const clean = (value: string | null) => (value && !value.startsWith("0000") ? value : "");
  return rows.map((row) => ({
    returnId: row.return_id,
    orderId: row.order_id,
    customer: `${row.firstname} ${row.lastname}`.trim(),
    product: row.product,
    model: row.model,
    statusId: row.return_status_id,
    statusName: statusNames.get(row.return_status_id) ?? `حالة ${row.return_status_id}`,
    dateAdded: clean(row.date_added),
    dateModified: clean(row.date_modified),
  }));
}

/** The return statuses a seller can filter by. */
export async function sellerReturnStatuses(languageId: number) {
  const rows = await db.returnStatus.findMany({
    where: { language_id: languageId },
    select: { return_status_id: true, name: true },
    orderBy: { return_status_id: "asc" },
  });
  return rows.map((row) => ({ id: row.return_status_id, name: row.name }));
}

/**
 * The seller closing their own shop, which is what the old «قم بإزالة البائع»
 * link does: the store row is marked removed and switched off. The customer
 * account stays; only the shop goes.
 */
export async function removeSellerStore(sellerId: number): Promise<boolean> {
  const stores = await db.purpletreeVendorStores.findMany({
    where: { seller_id: sellerId, is_removed: false },
    select: { id: true },
  });
  if (stores.length === 0) return false;
  await db.purpletreeVendorStores.updateMany({
    where: { seller_id: sellerId },
    data: { is_removed: true, store_status: false },
  });
  return true;
}

/** The shop's products as the bulk screen exports them. */
export async function listSellerProductsForExport(sellerId: number, languageId: number) {
  const links = await db.purpletreeVendorProducts.findMany({
    where: { seller_id: sellerId },
    select: { product_id: true },
    take: 2000,
  });
  const ids = links.map((row) => row.product_id);
  if (ids.length === 0) return [];
  const [products, descriptions] = await Promise.all([
    db.product.findMany({
      where: { product_id: { in: ids } },
      select: { product_id: true, model: true, sku: true, price: true, quantity: true, status: true },
    }),
    db.productDescription.findMany({
      where: { product_id: { in: ids }, language_id: languageId },
      select: { product_id: true, name: true },
    }),
  ]);
  const names = new Map(descriptions.map((row) => [row.product_id, row.name]));
  return products.map((row) => ({
    name: names.get(row.product_id) ?? "",
    model: row.model,
    sku: row.sku,
    price: Number(row.price),
    quantity: row.quantity,
    status: row.status,
  }));
}

export type BulkImportRow = {
  name: string;
  model: string;
  sku?: string;
  price: number;
  quantity: number;
  description?: string;
};

/**
 * تحميل المنتج بالجملة: rows from a CSV become products the seller owns.
 * A row whose match column already exists is skipped when asked, never silently
 * overwritten, so a second import cannot duplicate a catalogue.
 */
export async function bulkImportSellerProducts(
  sellerId: number,
  rows: BulkImportRow[],
  languageId: number,
  matchBy: "model" | "sku",
  skipExisting: boolean,
): Promise<{ created: number; skipped: number; failed: { row: number; reason: string }[] }> {
  const { createSellerProduct } = await import("./vendors");
  const failed: { row: number; reason: string }[] = [];
  let created = 0;
  let skipped = 0;

  const keys = rows.map((row) => (matchBy === "sku" ? row.sku ?? "" : row.model)).filter(Boolean);
  const existing = keys.length
    ? await db.product.findMany({
        where: matchBy === "sku" ? { sku: { in: keys } } : { model: { in: keys } },
        select: { model: true, sku: true },
      })
    : [];
  const taken = new Set(existing.map((row) => (matchBy === "sku" ? row.sku : row.model)));

  for (const [index, row] of rows.entries()) {
    const key = matchBy === "sku" ? row.sku ?? "" : row.model;
    if (!row.name.trim() || !key.trim()) {
      failed.push({ row: index + 1, reason: "الاسم وعمود المطابقة مطلوبين." });
      continue;
    }
    if (skipExisting && taken.has(key)) {
      skipped += 1;
      continue;
    }
    try {
      await createSellerProduct(
        sellerId,
        {
          name: row.name.trim(),
          description: row.description ?? "",
          model: row.model.trim(),
          sku: row.sku ?? "",
          price: Number.isFinite(row.price) ? row.price : 0,
          quantity: Number.isFinite(row.quantity) ? row.quantity : 0,
          categoryIds: [],
        },
        languageId,
      );
      created += 1;
      taken.add(key);
    } catch (error) {
      failed.push({ row: index + 1, reason: error instanceof Error ? error.message.slice(0, 120) : "تعذّر الحفظ." });
    }
  }
  return { created, skipped, failed };
}

export type SellerCommissionInvoiceRow = {
  id: number;
  createdAt: string;
  totalCommission: number;
  totalPayAmount: number;
};

const cleanDate = (value: string | null) => (value && !value.startsWith("0000") ? value : "");

/**
 * The commission invoices cut against this shop.
 *
 * The invoice row carries no seller of its own; a seller is on the invoice
 * through its item lines, so an invoice belongs to the shop when one of its
 * lines does. The old seller screen filters on the two dates only.
 */
export async function listSellerCommissionInvoices(
  sellerId: number,
  filters: { from?: string; to?: string },
): Promise<SellerCommissionInvoiceRow[]> {
  const rows = await db.$queryRaw<
    { id: number; created_at: string | null; total_commission: unknown; total_pay_amount: unknown }[]
  >`
    SELECT ci.id, CAST(ci.created_at AS CHAR) AS created_at, ci.total_commission, ci.total_pay_amount
    FROM oc_purpletree_vendor_commission_invoice ci
    WHERE EXISTS (
      SELECT 1 FROM oc_purpletree_vendor_commission_invoice_items i
      WHERE i.commission_id = ci.id AND i.seller_id = ${sellerId}
    )
      AND (${filters.from ?? null} IS NULL OR DATE(ci.created_at) >= ${filters.from ?? null})
      AND (${filters.to ?? null} IS NULL OR DATE(ci.created_at) <= ${filters.to ?? null})
    ORDER BY ci.id DESC
    LIMIT 200
  `;
  return rows.map((row) => ({
    id: row.id,
    createdAt: cleanDate(row.created_at),
    totalCommission: toNumber(row.total_commission as never) ?? 0,
    totalPayAmount: toNumber(row.total_pay_amount as never) ?? 0,
  }));
}

export type SellerCommissionInvoiceDetail = {
  invoice: SellerCommissionInvoiceRow & {
    totalAmount?: number;
    sellerCouponAmount?: number;
  };
  /** The store's own details, from its settings, as the old invoice prints them. */
  store?: { name: string; owner: string; address: string; email: string; phone: string };
  /** The seller's own details, printed against the store's on the invoice. */
  seller?: {
    name: string;
    company: string;
    address: string;
    city: string;
    zone: string;
    country: string;
    postcode: string;
    phone: string;
    email: string;
  };
  lines: { orderId: number; product: string; quantity: number; price: number; commission: number }[];
};

/** One invoice, with the sales it was cut from, as the seller's own copy of it. */
export async function getSellerCommissionInvoice(
  sellerId: number,
  invoiceId: number,
  languageId: number,
): Promise<SellerCommissionInvoiceDetail | null> {
  const invoices = await db.$queryRaw<
    {
      id: number;
      created_at: string | null;
      total_amount: unknown;
      total_commission: unknown;
      total_pay_amount: unknown;
      seller_coupon_amount: unknown;
    }[]
  >`
    SELECT ci.id, CAST(ci.created_at AS CHAR) AS created_at, ci.total_amount, ci.total_commission,
           ci.total_pay_amount, ci.seller_coupon_amount
    FROM oc_purpletree_vendor_commission_invoice ci
    WHERE ci.id = ${invoiceId}
      AND EXISTS (
        SELECT 1 FROM oc_purpletree_vendor_commission_invoice_items i
        WHERE i.commission_id = ci.id AND i.seller_id = ${sellerId}
      )
    LIMIT 1
  `;
  const invoice = invoices[0];
  if (!invoice) return null;

  // The old screen prints one line per sale: order, product, quantity, the product's price, the
  // commission taken and the line's total.
  const lines = await db.$queryRaw<
    {
      order_id: number;
      product: string | null;
      quantity: number | null;
      price: unknown;
      total_commission: unknown;
      commission_fixed: unknown;
      commission_percent: unknown;
    }[]
  >`
    SELECT i.order_id, pd.name AS product, op.quantity, op.price, i.total_commission,
           i.commission_fixed, i.commission_percent
    FROM oc_purpletree_vendor_commission_invoice_items i
    LEFT JOIN oc_product_description pd ON pd.product_id = i.product_id AND pd.language_id = ${languageId}
    LEFT JOIN oc_order_product op ON op.order_id = i.order_id AND op.product_id = i.product_id
    WHERE i.commission_id = ${invoiceId} AND i.seller_id = ${sellerId}
    ORDER BY i.order_id DESC
    LIMIT 500
  `;

  // The seller's own block: the details the old invoice prints against the store's.
  const sellerRows = await db.$queryRaw<
    {
      firstname: string | null;
      lastname: string | null;
      email: string | null;
      telephone: string | null;
      company: string | null;
      address_1: string | null;
      address_2: string | null;
      city: string | null;
      postcode: string | null;
      country: string | null;
      zone: string | null;
    }[]
  >`
    SELECT c.firstname, c.lastname, c.email, c.telephone,
           a.company, a.address_1, a.address_2, a.city, a.postcode,
           co.name AS country, z.name AS zone
    FROM oc_customer c
    LEFT JOIN oc_address a ON a.customer_id = c.customer_id AND a.address_id = c.address_id
    LEFT JOIN oc_country co ON co.country_id = a.country_id
    LEFT JOIN oc_zone z ON z.zone_id = a.zone_id
    WHERE c.customer_id = ${sellerId}
    LIMIT 1
  `;
  const seller = sellerRows[0];

  // The store's own block, from the same settings the old invoice printed.
  const { readSetting } = await import("./store-settings");
  const [storeName, storeOwner, storeAddress, storeEmail, storePhone] = await Promise.all([
    readSetting("config_name"),
    readSetting("config_owner"),
    readSetting("config_address"),
    readSetting("config_email"),
    readSetting("config_telephone"),
  ]);

  return {
    invoice: {
      id: invoice.id,
      createdAt: cleanDate(invoice.created_at),
      totalAmount: toNumber(invoice.total_amount as never) ?? 0,
      totalCommission: toNumber(invoice.total_commission as never) ?? 0,
      totalPayAmount: toNumber(invoice.total_pay_amount as never) ?? 0,
      sellerCouponAmount: toNumber(invoice.seller_coupon_amount as never) ?? 0,
    },
    store: { name: storeName, owner: storeOwner, address: storeAddress, email: storeEmail, phone: storePhone },
    seller: {
      name: [seller?.firstname ?? "", seller?.lastname ?? ""].join(" ").trim(),
      company: seller?.company ?? "",
      address: [seller?.address_1 ?? "", seller?.address_2 ?? ""].filter((value) => value !== "").join("، "),
      city: seller?.city ?? "",
      zone: seller?.zone ?? "",
      country: seller?.country ?? "",
      postcode: seller?.postcode ?? "",
      phone: seller?.telephone ?? "",
      email: seller?.email ?? "",
    },
    lines: lines.map((line) => ({
      orderId: line.order_id,
      product: line.product ?? `منتج ${line.order_id}`,
      quantity: line.quantity ?? 0,
      price: toNumber(line.price as never) ?? 0,
      commission: toNumber(line.total_commission as never) ?? 0,
    })),
  };
}

export type SellerSubscriptionRow = {
  id: number;
  planName: string;
  statusName: string;
  active: string;
  startDate: string;
  endDate: string;
  createdDate: string;
  invoiceId: number;
};

/**
 * الاشتراكات: the plans this shop has subscribed to.
 *
 * Read the way the old controller reads it: the seller plan joined to its invoice and that invoice's status
 * name, the plan name from the description, and نشيط from `new_status` when the store runs several plans at
 * once and from `status` otherwise. A zero end date means "not closed yet", and the old screen shows it as the
 * start date plus the plan's validity.
 */
export async function listSellerSubscriptions(sellerId: number, languageId: number): Promise<SellerSubscriptionRow[]> {
  const rows = await db.$queryRaw<
    {
      id: number;
      invoice_id: number;
      plan_id: number;
      status: number;
      new_status: number;
      start_date: string | null;
      end_date: string | null;
      created_date: string | null;
      plan_name: string | null;
      status_name: string | null;
      validity: number | null;
    }[]
  >`
    SELECT sp.id, sp.invoice_id, sp.plan_id, sp.status, sp.new_status,
           CAST(sp.start_date AS CHAR) AS start_date,
           CAST(sp.end_date AS CHAR) AS end_date,
           CAST(sp.created_date AS CHAR) AS created_date,
           pd.plan_name,
           sl.status AS status_name,
           p.validity
    FROM oc_purpletree_vendor_seller_plan sp
    LEFT JOIN oc_purpletree_vendor_plan_invoice i ON i.invoice_id = sp.invoice_id
    LEFT JOIN oc_purpletree_vendor_plan_invoice_status_l sl
      ON sl.status_id = i.status_id AND sl.language_id = ${languageId}
    LEFT JOIN oc_purpletree_vendor_plan_description pd
      ON pd.plan_id = sp.plan_id AND pd.language_id = ${languageId}
    LEFT JOIN oc_purpletree_vendor_plan p ON p.plan_id = sp.plan_id
    WHERE sp.seller_id = ${sellerId}
    ORDER BY sp.id DESC
    LIMIT 200
  `;
  const multiplePlans = await db.setting
    .findFirst({
      where: { key: "module_purpletree_multivendor_multiple_subscription_plan_active" },
      select: { value: true },
    })
    .catch(() => null);
  const useNewStatus = (multiplePlans?.value ?? "0") === "1";
  const day = (value: string | null) => (value && !value.startsWith("0000") ? value.slice(0, 10) : "");
  return rows.map((row) => {
    const start = day(row.start_date);
    let end = day(row.end_date);
    if (!end && start && row.validity) {
      const startAt = new Date(`${start}T00:00:00Z`);
      startAt.setUTCDate(startAt.getUTCDate() + Number(row.validity));
      end = startAt.toISOString().slice(0, 10);
    }
    const flag = useNewStatus ? row.new_status : row.status;
    return {
      id: row.id,
      planName: row.plan_name ?? `خطة ${row.plan_id}`,
      statusName: row.status_name ?? "",
      active: flag === 1 ? "نعم" : "لا",
      startDate: start,
      endDate: end,
      createdDate: day(row.created_date),
      invoiceId: row.invoice_id,
    };
  });
}

export type SellerBlogPostInput = {
  id?: number;
  image: string;
  sortOrder: number;
  status: boolean;
  descriptions: {
    languageId: number;
    title: string;
    description: string;
    metaTitle: string;
    metaKeyword: string;
    metaDescription: string;
    postTags: string;
  }[];
};

/** One post of this shop, with every language's text, for the old form. */
export async function getSellerBlogPost(sellerId: number, postId: number) {
  const posts = await db.purpletreeVendorBlogPost.findMany({
    where: { blog_post_id: postId, seller_id: sellerId },
    select: { blog_post_id: true, image: true, author: true, sort_order: true, status: true },
    take: 1,
  });
  const post = posts[0];
  if (!post) return null;
  const descriptions = await db.$queryRaw<
    {
      language_id: number;
      title: string | null;
      description: string | null;
      meta_title: string | null;
      meta_keyword: string | null;
      meta_description: string | null;
      post_tags: string | null;
    }[]
  >`
    SELECT language_id, title, description, meta_title, meta_keyword, meta_description, post_tags
    FROM oc_purpletree_vendor_blog_post_description WHERE blog_post_id = ${postId}
  `;
  return {
    id: post.blog_post_id,
    image: post.image,
    author: post.author,
    sortOrder: post.sort_order,
    status: post.status,
    descriptions: descriptions.map((row) => ({
      languageId: Number(row.language_id),
      title: row.title ?? "",
      description: row.description ?? "",
      metaTitle: row.meta_title ?? "",
      metaKeyword: row.meta_keyword ?? "",
      metaDescription: row.meta_description ?? "",
      postTags: row.post_tags ?? "",
    })),
  };
}

/** Saving a post: the row plus one description row per language, as the old form posts it. */
export async function saveSellerBlogPost(sellerId: number, input: SellerBlogPostInput): Promise<number> {
  return db.$transaction(async (tx) => {
    let postId = Number(input.id ?? 0);
    if (postId > 0) {
      const owned = await tx.purpletreeVendorBlogPost.count({ where: { blog_post_id: postId, seller_id: sellerId } });
      if (owned === 0) throw new BadRequestException("المقال مش على متجرك.");
      await tx.purpletreeVendorBlogPost.update({
        where: { blog_post_id: postId },
        data: { image: input.image, sort_order: input.sortOrder, status: input.status, updated_at: new Date() },
      });
      await tx.$executeRaw`DELETE FROM oc_purpletree_vendor_blog_post_description WHERE blog_post_id = ${postId}`;
    } else {
      const created = await tx.purpletreeVendorBlogPost.create({
        data: {
          seller_id: sellerId,
          image: input.image,
          author: "",
          sort_order: input.sortOrder,
          status: input.status,
          created_at: new Date(),
          updated_at: new Date(),
        },
        select: { blog_post_id: true },
      });
      postId = created.blog_post_id;
    }
    for (const entry of input.descriptions) {
      if (!entry.title && !entry.description) continue;
      await tx.$executeRaw`
        INSERT INTO oc_purpletree_vendor_blog_post_description
          (blog_post_id, language_id, title, description, meta_title, meta_keyword, meta_description, post_tags)
        VALUES (${postId}, ${entry.languageId}, ${entry.title}, ${entry.description}, ${entry.metaTitle},
                ${entry.metaKeyword}, ${entry.metaDescription}, ${entry.postTags})
      `;
    }
    return postId;
  });
}

/**
 * صفات المنتج / أنواع مواصفات: the seller creates its own attributes and attribute
 * groups, the same way the old panel's attribute_form does — one attribute row, its
 * per-language names, and the link row that makes it visible to this seller only.
 */
export type SellerNameInput = { languageId: number; name: string };
export type SellerOptionValueRow = {
  id: number;
  image: string;
  sortOrder: number;
  names: { languageId: number; name: string }[];
};
export type SellerOptionRow = {
  id: number;
  name: string;
  group: string;
  sortOrder: number;
  type: string;
  names: { languageId: number; name: string }[];
  values: SellerOptionValueRow[];
};
export type SellerAttributeInput = { groupId: number; sortOrder: number; names: SellerNameInput[] };
export type SellerGroupInput = { sortOrder: number; names: SellerNameInput[] };

function cleanNames(names: SellerNameInput[]): SellerNameInput[] {
  return (names ?? [])
    .map((row) => ({ languageId: Number(row.languageId), name: String(row.name ?? "").trim() }))
    .filter((row) => row.name !== "" && Number.isInteger(row.languageId) && row.languageId > 0);
}

/** The languages the shop prints names in, and the groups this seller may file an attribute under. */
export async function sellerAttributeFormOptions(sellerId: number, languageId: number) {
  const [languages, groups] = await Promise.all([
    db.language.findMany({ orderBy: { language_id: "asc" }, select: { language_id: true, name: true, code: true } }),
    listSellerAttributeGroups(sellerId, languageId),
  ]);
  return { languages, groups };
}

export async function createSellerAttribute(sellerId: number, input: SellerAttributeInput): Promise<number> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم السمة مطلوب.");
  const mine = await db.purpletreeVendorAttributeGroup.count({
    where: { seller_id: sellerId, attribute_group_id: input.groupId },
  });
  if (mine === 0) throw new BadRequestException("اعمل نوع مواصفات الأول واختاره.");
  return db.$transaction(async (tx) => {
    const created = await tx.attribute.create({
      data: { attribute_group_id: input.groupId, sort_order: Number(input.sortOrder) || 0 },
      select: { attribute_id: true },
    });
    await tx.purpletreeVendorAttribute.create({
      data: { seller_id: sellerId, attribute_id: created.attribute_id },
    });
    await tx.attributeDescription.createMany({
      data: names.map((row) => ({ attribute_id: created.attribute_id, language_id: row.languageId, name: row.name })),
    });
    return created.attribute_id;
  });
}

export async function updateSellerAttribute(sellerId: number, attributeId: number, input: SellerAttributeInput): Promise<boolean> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم السمة مطلوب.");
  const owned = await db.purpletreeVendorAttribute.count({ where: { seller_id: sellerId, attribute_id: attributeId } });
  if (owned === 0) throw new BadRequestException("السمة مش على متجرك.");
  await db.$transaction(async (tx) => {
    await tx.attribute.update({
      where: { attribute_id: attributeId },
      data: { attribute_group_id: input.groupId, sort_order: Number(input.sortOrder) || 0 },
    });
    await tx.attributeDescription.deleteMany({ where: { attribute_id: attributeId } });
    await tx.attributeDescription.createMany({
      data: names.map((row) => ({ attribute_id: attributeId, language_id: row.languageId, name: row.name })),
    });
  });
  return true;
}

export async function deleteSellerAttribute(sellerId: number, attributeId: number): Promise<boolean> {
  const owned = await db.purpletreeVendorAttribute.count({ where: { seller_id: sellerId, attribute_id: attributeId } });
  if (owned === 0) throw new BadRequestException("السمة مش على متجرك.");
  await db.$transaction(async (tx) => {
    await tx.productAttribute.deleteMany({ where: { attribute_id: attributeId } });
    await tx.attributeDescription.deleteMany({ where: { attribute_id: attributeId } });
    await tx.purpletreeVendorAttribute.deleteMany({ where: { attribute_id: attributeId } });
    await tx.attribute.delete({ where: { attribute_id: attributeId } });
  });
  return true;
}

export async function createSellerAttributeGroup(sellerId: number, input: SellerGroupInput): Promise<number> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم النوع مطلوب.");
  return db.$transaction(async (tx) => {
    const created = await tx.attributeGroup.create({
      data: { sort_order: Number(input.sortOrder) || 0 },
      select: { attribute_group_id: true },
    });
    await tx.purpletreeVendorAttributeGroup.create({
      data: { seller_id: sellerId, attribute_group_id: created.attribute_group_id },
    });
    await tx.attributeGroupDescription.createMany({
      data: names.map((row) => ({
        attribute_group_id: created.attribute_group_id,
        language_id: row.languageId,
        name: row.name,
      })),
    });
    return created.attribute_group_id;
  });
}

export async function updateSellerAttributeGroup(sellerId: number, groupId: number, input: SellerGroupInput): Promise<boolean> {
  const names = cleanNames(input.names);
  if (names.length === 0) throw new BadRequestException("اسم النوع مطلوب.");
  const owned = await db.purpletreeVendorAttributeGroup.count({
    where: { seller_id: sellerId, attribute_group_id: groupId },
  });
  if (owned === 0) throw new BadRequestException("النوع مش على متجرك.");
  await db.$transaction(async (tx) => {
    await tx.attributeGroup.update({ where: { attribute_group_id: groupId }, data: { sort_order: Number(input.sortOrder) || 0 } });
    await tx.attributeGroupDescription.deleteMany({ where: { attribute_group_id: groupId } });
    await tx.attributeGroupDescription.createMany({
      data: names.map((row) => ({ attribute_group_id: groupId, language_id: row.languageId, name: row.name })),
    });
  });
  return true;
}

export async function deleteSellerAttributeGroup(sellerId: number, groupId: number): Promise<boolean> {
  const owned = await db.purpletreeVendorAttributeGroup.count({
    where: { seller_id: sellerId, attribute_group_id: groupId },
  });
  if (owned === 0) throw new BadRequestException("النوع مش على متجرك.");
  const links = await db.purpletreeVendorAttribute.findMany({ where: { seller_id: sellerId }, select: { attribute_id: true } });
  const used = await db.attribute.count({
    where: { attribute_group_id: groupId, attribute_id: { in: links.map((row) => row.attribute_id) } },
  });
  if (used > 0) throw new BadRequestException("فيه صفات لسه تحت النوع ده. امسحها الأول.");
  await db.$transaction(async (tx) => {
    await tx.attributeGroupDescription.deleteMany({ where: { attribute_group_id: groupId } });
    await tx.purpletreeVendorAttributeGroup.deleteMany({ where: { attribute_group_id: groupId } });
    await tx.attributeGroup.delete({ where: { attribute_group_id: groupId } });
  });
  return true;
}
