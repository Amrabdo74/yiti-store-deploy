import { BadRequestException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { toNumber } from "./money";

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
  zone: string;
  weightFrom: number;
  weightTo: number;
  price: number;
};

/** The shop's own shipping rates, per zone and weight band. */
export async function listSellerShipping(sellerId: number, languageId: number): Promise<SellerShippingRow[]> {
  const rows = await db.purpletreeVendorGeozone.findMany({
    where: { seller_id: sellerId },
    orderBy: [{ geo_zone_id: "asc" }, { weight_from: "asc" }],
    select: {
      id: true,
      geo_zone_id: true,
      weight_from: true,
      weight_to: true,
      price: true,
    },
  });
  const zones = await db.geoZone.findMany({
    where: { geo_zone_id: { in: [...new Set(rows.map((row) => row.geo_zone_id))] } },
    select: { geo_zone_id: true, name: true },
  });
  const names = new Map(zones.map((zone) => [zone.geo_zone_id, zone.name]));
  return rows.map((row) => ({
    id: row.id,
    zone: names.get(row.geo_zone_id) ?? `#${row.geo_zone_id}`,
    weightFrom: toNumber(row.weight_from),
    weightTo: toNumber(row.weight_to),
    price: toNumber(row.price),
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
  isCurrent: boolean;
  endsOn: string | null;
};

/** The subscription plans on offer, and which one this shop is on. */
export async function listSellerPlans(sellerId: number, languageId: number): Promise<SellerPlanRow[]> {
  const [plans, descriptions, current] = await Promise.all([
    db.purpletreeVendorPlan.findMany({ orderBy: { plan_id: "asc" } }),
    db.purpletreeVendorPlanDescription.findMany({ where: { language_id: languageId }, select: { plan_id: true, plan_name: true } }),
    db.purpletreeVendorSellerPlan.findFirst({
      where: { seller_id: sellerId },
      orderBy: { id: "desc" },
      select: { plan_id: true, end_date: true },
    }),
  ]);
  const names = new Map(descriptions.map((row) => [row.plan_id, row.plan_name]));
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
    endsOn: current?.plan_id === plan.plan_id ? current.end_date.toISOString() : null,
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

export async function listSellerAttributes(sellerId: number, languageId: number): Promise<SellerNamedRow[]> {
  const links = await db.purpletreeVendorAttribute.findMany({ where: { seller_id: sellerId }, select: { attribute_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.attribute_id);
  const names = await db.attributeDescription.findMany({
    where: { attribute_id: { in: ids }, language_id: languageId },
    select: { attribute_id: true, name: true },
  });
  const map = new Map(names.map((row) => [row.attribute_id, row.name]));
  return ids.map((id) => ({ id, name: map.get(id) ?? `#${id}` }));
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

export async function listSellerOptions(sellerId: number, languageId: number): Promise<SellerNamedRow[]> {
  const links = await db.purpletreeVendorOption.findMany({ where: { seller_id: sellerId }, select: { option_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.option_id);
  const names = await db.optionDescription.findMany({
    where: { option_id: { in: ids }, language_id: languageId },
    select: { option_id: true, name: true },
  });
  const map = new Map(names.map((row) => [row.option_id, row.name]));
  return ids.map((id) => ({ id, name: map.get(id) ?? `#${id}` }));
}

export async function listSellerDownloads(sellerId: number, languageId: number): Promise<SellerNamedRow[]> {
  const links = await db.purpletreeVendorDownloads.findMany({ where: { seller_id: sellerId }, select: { download_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.download_id);
  const [files, names] = await Promise.all([
    db.download.findMany({ where: { download_id: { in: ids } }, select: { download_id: true, filename: true } }),
    db.downloadDescription.findMany({ where: { download_id: { in: ids }, language_id: languageId }, select: { download_id: true, name: true } }),
  ]);
  const fileMap = new Map(files.map((row) => [row.download_id, row.filename]));
  const nameMap = new Map(names.map((row) => [row.download_id, row.name]));
  return ids.map((id) => ({ id, name: nameMap.get(id) ?? `#${id}`, extra: fileMap.get(id) ?? "" }));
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
